import React, { useState, useEffect } from 'react';
import {
  Box,
  Grid,
  Card,
  CardContent,
  Typography,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Button,
  Alert,
  Divider,
  Chip,
  InputAdornment,
  Switch,
  FormControlLabel
} from '@mui/material';
import {
  TrendingUp,
  TrendingDown,
  Calculate,
  Send,
  Warning
} from '@mui/icons-material';

interface OrderEntryProps {
  accountId: string;
  onOrderPlaced?: () => void;
}

interface QuoteData {
  symbol: string;
  bid: number;
  ask: number;
  last: number;
  change: number;
  changePercent: number;
}

interface OrderPreview {
  estimatedCost: number;
  estimatedValue: number;
  commission: number;
  buyingPowerRequired: number;
  riskRewardRatio?: number;
}

const OrderEntry: React.FC<OrderEntryProps> = ({ accountId, onOrderPlaced }) => {
  const [formData, setFormData] = useState({
    symbol: '',
    side: 'buy',
    orderType: 'market',
    quantity: '',
    limitPrice: '',
    stopPrice: '',
    timeInForce: 'day',
    takeProfitPrice: '',
    stopLossPrice: '',
    notes: ''
  });

  const [quote, setQuote] = useState<QuoteData | null>(null);
  const [orderPreview, setOrderPreview] = useState<OrderPreview | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [advancedMode, setAdvancedMode] = useState(false);
  const [bracketOrder, setBracketOrder] = useState(false);

  useEffect(() => {
    if (formData.symbol && formData.symbol.length >= 2) {
      fetchQuote();
    }
  }, [formData.symbol]);

  useEffect(() => {
    if (formData.quantity && quote) {
      calculateOrderPreview();
    }
  }, [formData.quantity, formData.limitPrice, formData.side, quote]);

  const fetchQuote = async () => {
    try {
      // Mock quote data for demo
      const mockQuote: QuoteData = {
        symbol: formData.symbol.toUpperCase(),
        bid: 149.50,
        ask: 149.52,
        last: 149.51,
        change: 1.25,
        changePercent: 0.84
      };
      setQuote(mockQuote);
    } catch (error) {
      console.error('Failed to fetch quote:', error);
    }
  };

  const calculateOrderPreview = () => {
    if (!quote || !formData.quantity) return;

    const quantity = parseFloat(formData.quantity);
    let price = quote.last;

    if (formData.orderType === 'limit' && formData.limitPrice) {
      price = parseFloat(formData.limitPrice);
    }

    const estimatedValue = quantity * price;
    const commission = Math.max(0.50, estimatedValue * 0.0001); // Mock commission
    const estimatedCost = estimatedValue + commission;

    const preview: OrderPreview = {
      estimatedCost,
      estimatedValue,
      commission,
      buyingPowerRequired: formData.side === 'buy' ? estimatedCost : 0
    };

    // Calculate risk/reward ratio for bracket orders
    if (bracketOrder && formData.takeProfitPrice && formData.stopLossPrice) {
      const entryPrice = price;
      const takeProfit = parseFloat(formData.takeProfitPrice);
      const stopLoss = parseFloat(formData.stopLossPrice);

      if (formData.side === 'buy') {
        const reward = takeProfit - entryPrice;
        const risk = entryPrice - stopLoss;
        preview.riskRewardRatio = risk > 0 ? reward / risk : 0;
      } else {
        const reward = entryPrice - takeProfit;
        const risk = stopLoss - entryPrice;
        preview.riskRewardRatio = risk > 0 ? reward / risk : 0;
      }
    }

    setOrderPreview(preview);
  };

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    setError(null);
    setSuccess(null);
  };

  const validateOrder = (): string | null => {
    if (!formData.symbol) return 'Symbol is required';
    if (!formData.quantity || parseFloat(formData.quantity) <= 0) return 'Valid quantity is required';
    
    if (formData.orderType === 'limit' && (!formData.limitPrice || parseFloat(formData.limitPrice) <= 0)) {
      return 'Valid limit price is required for limit orders';
    }
    
    if (formData.orderType === 'stop' && (!formData.stopPrice || parseFloat(formData.stopPrice) <= 0)) {
      return 'Valid stop price is required for stop orders';
    }

    if (bracketOrder) {
      if (!formData.takeProfitPrice || parseFloat(formData.takeProfitPrice) <= 0) {
        return 'Valid take profit price is required for bracket orders';
      }
      if (!formData.stopLossPrice || parseFloat(formData.stopLossPrice) <= 0) {
        return 'Valid stop loss price is required for bracket orders';
      }
    }

    return null;
  };

  const submitOrder = async () => {
    const validationError = validateOrder();
    if (validationError) {
      setError(validationError);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const orderRequest = {
        account_id: accountId,
        symbol: formData.symbol.toUpperCase(),
        side: formData.side,
        quantity: parseFloat(formData.quantity),
        order_type: formData.orderType,
        limit_price: formData.limitPrice ? parseFloat(formData.limitPrice) : null,
        stop_price: formData.stopPrice ? parseFloat(formData.stopPrice) : null,
        time_in_force: formData.timeInForce,
        take_profit_price: bracketOrder && formData.takeProfitPrice ? parseFloat(formData.takeProfitPrice) : null,
        stop_loss_price: bracketOrder && formData.stopLossPrice ? parseFloat(formData.stopLossPrice) : null,
        notes: formData.notes || null
      };

      const response = await fetch('/api/v1/trading/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(orderRequest),
      });

      if (response.ok) {
        const result = await response.json();
        setSuccess(`Order placed successfully! Order ID: ${result.id}`);
        
        // Reset form
        setFormData({
          symbol: '',
          side: 'buy',
          orderType: 'market',
          quantity: '',
          limitPrice: '',
          stopPrice: '',
          timeInForce: 'day',
          takeProfitPrice: '',
          stopLossPrice: '',
          notes: ''
        });
        
        setOrderPreview(null);
        setQuote(null);
        
        if (onOrderPlaced) {
          onOrderPlaced();
        }
      } else {
        const errorData = await response.json();
        setError(errorData.detail || 'Failed to place order');
      }
    } catch (error) {
      setError('Network error. Please try again.');
      console.error('Order submission error:', error);
    } finally {
      setLoading(false);
    }
  };

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(value);
  };

  return (
    <Box>
      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      {success && (
        <Alert severity="success" sx={{ mb: 2 }}>
          {success}
        </Alert>
      )}

      <Grid container spacing={3}>
        {/* Order Form */}
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Order Details
              </Typography>

              <Grid container spacing={2}>
                <Grid item xs={12}>
                  <TextField
                    fullWidth
                    label="Symbol"
                    value={formData.symbol}
                    onChange={(e) => handleInputChange('symbol', e.target.value.toUpperCase())}
                    placeholder="AAPL"
                    inputProps={{ maxLength: 10 }}
                  />
                </Grid>

                <Grid item xs={6}>
                  <FormControl fullWidth>
                    <InputLabel>Side</InputLabel>
                    <Select
                      value={formData.side}
                      label="Side"
                      onChange={(e) => handleInputChange('side', e.target.value)}
                    >
                      <MenuItem value="buy">Buy</MenuItem>
                      <MenuItem value="sell">Sell</MenuItem>
                    </Select>
                  </FormControl>
                </Grid>

                <Grid item xs={6}>
                  <FormControl fullWidth>
                    <InputLabel>Order Type</InputLabel>
                    <Select
                      value={formData.orderType}
                      label="Order Type"
                      onChange={(e) => handleInputChange('orderType', e.target.value)}
                    >
                      <MenuItem value="market">Market</MenuItem>
                      <MenuItem value="limit">Limit</MenuItem>
                      <MenuItem value="stop">Stop</MenuItem>
                      <MenuItem value="stop_limit">Stop Limit</MenuItem>
                    </Select>
                  </FormControl>
                </Grid>

                <Grid item xs={12}>
                  <TextField
                    fullWidth
                    label="Quantity"
                    type="number"
                    value={formData.quantity}
                    onChange={(e) => handleInputChange('quantity', e.target.value)}
                    InputProps={{
                      inputProps: { min: 0, step: 1 }
                    }}
                  />
                </Grid>

                {formData.orderType === 'limit' && (
                  <Grid item xs={12}>
                    <TextField
                      fullWidth
                      label="Limit Price"
                      type="number"
                      value={formData.limitPrice}
                      onChange={(e) => handleInputChange('limitPrice', e.target.value)}
                      InputProps={{
                        startAdornment: <InputAdornment position="start">$</InputAdornment>,
                        inputProps: { min: 0, step: 0.01 }
                      }}
                    />
                  </Grid>
                )}

                {(formData.orderType === 'stop' || formData.orderType === 'stop_limit') && (
                  <Grid item xs={12}>
                    <TextField
                      fullWidth
                      label="Stop Price"
                      type="number"
                      value={formData.stopPrice}
                      onChange={(e) => handleInputChange('stopPrice', e.target.value)}
                      InputProps={{
                        startAdornment: <InputAdornment position="start">$</InputAdornment>,
                        inputProps: { min: 0, step: 0.01 }
                      }}
                    />
                  </Grid>
                )}

                {advancedMode && (
                  <>
                    <Grid item xs={12}>
                      <FormControl fullWidth>
                        <InputLabel>Time in Force</InputLabel>
                        <Select
                          value={formData.timeInForce}
                          label="Time in Force"
                          onChange={(e) => handleInputChange('timeInForce', e.target.value)}
                        >
                          <MenuItem value="day">Day</MenuItem>
                          <MenuItem value="gtc">Good Till Cancelled</MenuItem>
                          <MenuItem value="ioc">Immediate or Cancel</MenuItem>
                          <MenuItem value="fok">Fill or Kill</MenuItem>
                        </Select>
                      </FormControl>
                    </Grid>

                    <Grid item xs={12}>
                      <FormControlLabel
                        control={
                          <Switch
                            checked={bracketOrder}
                            onChange={(e) => setBracketOrder(e.target.checked)}
                          />
                        }
                        label="Bracket Order (Take Profit + Stop Loss)"
                      />
                    </Grid>

                    {bracketOrder && (
                      <>
                        <Grid item xs={6}>
                          <TextField
                            fullWidth
                            label="Take Profit"
                            type="number"
                            value={formData.takeProfitPrice}
                            onChange={(e) => handleInputChange('takeProfitPrice', e.target.value)}
                            InputProps={{
                              startAdornment: <InputAdornment position="start">$</InputAdornment>,
                              inputProps: { min: 0, step: 0.01 }
                            }}
                          />
                        </Grid>

                        <Grid item xs={6}>
                          <TextField
                            fullWidth
                            label="Stop Loss"
                            type="number"
                            value={formData.stopLossPrice}
                            onChange={(e) => handleInputChange('stopLossPrice', e.target.value)}
                            InputProps={{
                              startAdornment: <InputAdornment position="start">$</InputAdornment>,
                              inputProps: { min: 0, step: 0.01 }
                            }}
                          />
                        </Grid>
                      </>
                    )}

                    <Grid item xs={12}>
                      <TextField
                        fullWidth
                        label="Notes"
                        multiline
                        rows={2}
                        value={formData.notes}
                        onChange={(e) => handleInputChange('notes', e.target.value)}
                        placeholder="Optional order notes..."
                      />
                    </Grid>
                  </>
                )}

                <Grid item xs={12}>
                  <FormControlLabel
                    control={
                      <Switch
                        checked={advancedMode}
                        onChange={(e) => setAdvancedMode(e.target.checked)}
                      />
                    }
                    label="Advanced Options"
                  />
                </Grid>
              </Grid>
            </CardContent>
          </Card>
        </Grid>

        {/* Quote and Preview */}
        <Grid item xs={12} md={6}>
          {/* Quote Card */}
          {quote && (
            <Card sx={{ mb: 2 }}>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  {quote.symbol} Quote
                </Typography>
                
                <Grid container spacing={2}>
                  <Grid item xs={4}>
                    <Typography variant="body2" color="text.secondary">Bid</Typography>
                    <Typography variant="h6">{formatCurrency(quote.bid)}</Typography>
                  </Grid>
                  <Grid item xs={4}>
                    <Typography variant="body2" color="text.secondary">Ask</Typography>
                    <Typography variant="h6">{formatCurrency(quote.ask)}</Typography>
                  </Grid>
                  <Grid item xs={4}>
                    <Typography variant="body2" color="text.secondary">Last</Typography>
                    <Typography variant="h6">{formatCurrency(quote.last)}</Typography>
                  </Grid>
                </Grid>

                <Box sx={{ mt: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                  {quote.change >= 0 ? (
                    <TrendingUp color="success" />
                  ) : (
                    <TrendingDown color="error" />
                  )}
                  <Typography 
                    color={quote.change >= 0 ? 'success.main' : 'error.main'}
                    fontWeight="bold"
                  >
                    {quote.change >= 0 ? '+' : ''}{formatCurrency(quote.change)} ({quote.changePercent.toFixed(2)}%)
                  </Typography>
                </Box>
              </CardContent>
            </Card>
          )}

          {/* Order Preview */}
          {orderPreview && (
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom sx={{ display: 'flex', alignItems: 'center' }}>
                  <Calculate sx={{ mr: 1 }} />
                  Order Preview
                </Typography>

                <Box sx={{ mb: 2 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                    <Typography variant="body2">Estimated Value:</Typography>
                    <Typography variant="body2" fontWeight="bold">
                      {formatCurrency(orderPreview.estimatedValue)}
                    </Typography>
                  </Box>

                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                    <Typography variant="body2">Commission:</Typography>
                    <Typography variant="body2">
                      {formatCurrency(orderPreview.commission)}
                    </Typography>
                  </Box>

                  <Divider sx={{ my: 1 }} />

                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                    <Typography variant="body2" fontWeight="bold">Total Cost:</Typography>
                    <Typography variant="body2" fontWeight="bold">
                      {formatCurrency(orderPreview.estimatedCost)}
                    </Typography>
                  </Box>

                  {formData.side === 'buy' && (
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                      <Typography variant="body2">Buying Power Required:</Typography>
                      <Typography variant="body2">
                        {formatCurrency(orderPreview.buyingPowerRequired)}
                      </Typography>
                    </Box>
                  )}

                  {orderPreview.riskRewardRatio && (
                    <Box sx={{ mt: 2 }}>
                      <Typography variant="body2" color="text.secondary">
                        Risk/Reward Ratio:
                      </Typography>
                      <Chip
                        label={`1:${orderPreview.riskRewardRatio.toFixed(2)}`}
                        color={orderPreview.riskRewardRatio >= 2 ? 'success' : orderPreview.riskRewardRatio >= 1 ? 'warning' : 'error'}
                        size="small"
                        sx={{ mt: 1 }}
                      />
                    </Box>
                  )}
                </Box>

                <Button
                  fullWidth
                  variant="contained"
                  size="large"
                  onClick={submitOrder}
                  disabled={loading}
                  startIcon={<Send />}
                  color={formData.side === 'buy' ? 'success' : 'error'}
                >
                  {loading ? 'Placing Order...' : `${formData.side.toUpperCase()} ${formData.quantity} ${formData.symbol}`}
                </Button>

                {orderPreview.riskRewardRatio && orderPreview.riskRewardRatio < 1 && (
                  <Alert severity="warning" sx={{ mt: 2 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center' }}>
                      <Warning sx={{ mr: 1 }} />
                      Poor risk/reward ratio. Consider adjusting your take profit or stop loss levels.
                    </Box>
                  </Alert>
                )}
              </CardContent>
            </Card>
          )}
        </Grid>
      </Grid>
    </Box>
  );
};

export { OrderEntry };
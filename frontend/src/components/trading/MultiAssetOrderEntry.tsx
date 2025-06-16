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
  FormControlLabel,
  Accordion,
  AccordionSummary,
  AccordionDetails
} from '@mui/material';
import {
  ExpandMore,
  Calculate,
  Send,
  Warning,
  Info
} from '@mui/icons-material';

import { AssetSelector, AssetInfo, AssetType } from './AssetSelector';

interface MultiAssetOrderEntryProps {
  accountId: string;
  onOrderPlaced?: () => void;
}

interface OrderFormData {
  symbol: string;
  assetType: AssetType;
  side: string;
  quantity: string;
  orderType: string;
  limitPrice: string;
  stopPrice: string;
  timeInForce: string;
  takeProfitPrice: string;
  stopLossPrice: string;
  notes: string;
}

interface OrderValidation {
  valid: boolean;
  symbol: string;
  asset_type: AssetType;
  tradable: boolean;
  reasons: string[];
  min_quantity?: number;
  max_quantity?: number;
  tick_size?: number;
  lot_size?: number;
  marginable: boolean;
  shortable: boolean;
  market_data?: any;
}

interface OrderPreview {
  estimatedCost: number;
  estimatedValue: number;
  commission: number;
  marginRequired: number;
  riskRewardRatio?: number;
}

const MultiAssetOrderEntry: React.FC<MultiAssetOrderEntryProps> = ({ accountId, onOrderPlaced }) => {
  const [selectedAsset, setSelectedAsset] = useState<AssetInfo | null>(null);
  const [showAssetSelector, setShowAssetSelector] = useState(true);
  const [formData, setFormData] = useState<OrderFormData>({
    symbol: '',
    assetType: AssetType.STOCK,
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

  const [validation, setValidation] = useState<OrderValidation | null>(null);
  const [orderPreview, setOrderPreview] = useState<OrderPreview | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [advancedMode, setAdvancedMode] = useState(false);
  const [bracketOrder, setBracketOrder] = useState(false);

  useEffect(() => {
    if (selectedAsset) {
      setFormData(prev => ({
        ...prev,
        symbol: selectedAsset.symbol,
        assetType: selectedAsset.asset_type
      }));
      setShowAssetSelector(false);
    }
  }, [selectedAsset]);

  useEffect(() => {
    if (formData.symbol && formData.quantity) {
      validateOrder();
      calculateOrderPreview();
    }
  }, [formData]);

  const validateOrder = async () => {
    if (!formData.symbol || !formData.quantity) return;

    try {
      const response = await fetch('/api/v1/multi-asset/validate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          symbol: formData.symbol,
          asset_type: formData.assetType,
          quantity: parseFloat(formData.quantity),
          order_type: formData.orderType,
          side: formData.side
        }),
      });

      if (response.ok) {
        const validationResult = await response.json();
        setValidation(validationResult);
      } else {
        // Mock validation for demo
        setValidation({
          valid: true,
          symbol: formData.symbol,
          asset_type: formData.assetType,
          tradable: true,
          reasons: [],
          marginable: formData.assetType === AssetType.STOCK,
          shortable: formData.assetType === AssetType.STOCK,
          market_data: {
            last_price: 150.00,
            bid_price: 149.98,
            ask_price: 150.02
          }
        });
      }
    } catch (err) {
      console.error('Validation error:', err);
    }
  };

  const calculateOrderPreview = async () => {
    if (!formData.quantity || !validation?.market_data) return;

    try {
      const quantity = parseFloat(formData.quantity);
      let price = validation.market_data.last_price;

      if (formData.orderType === 'limit' && formData.limitPrice) {
        price = parseFloat(formData.limitPrice);
      }

      // Calculate margin requirement
      const marginResponse = await fetch('/api/v1/multi-asset/margin-requirement', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          symbol: formData.symbol,
          asset_type: formData.assetType,
          quantity: quantity,
          price: price,
          side: formData.side
        }),
      });

      let marginRequired = quantity * price; // Default to full cost
      if (marginResponse.ok) {
        const marginData = await marginResponse.json();
        marginRequired = marginData.required_margin;
      }

      const estimatedValue = quantity * price;
      const commission = calculateCommission(estimatedValue, formData.assetType);
      const estimatedCost = estimatedValue + commission;

      const preview: OrderPreview = {
        estimatedCost,
        estimatedValue,
        commission,
        marginRequired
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
    } catch (err) {
      console.error('Preview calculation error:', err);
    }
  };

  const calculateCommission = (value: number, assetType: AssetType): number => {
    switch (assetType) {
      case AssetType.STOCK:
        return Math.max(0.50, value * 0.0001); // Min $0.50, 0.01%
      case AssetType.OPTION:
        return parseFloat(formData.quantity) * 0.50; // $0.50 per contract
      case AssetType.CRYPTO:
        return value * 0.005; // 0.5% for crypto
      default:
        return value * 0.001;
    }
  };

  const handleInputChange = (field: keyof OrderFormData, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    setError(null);
    setSuccess(null);
  };

  const validateOrderForm = (): string | null => {
    if (!formData.symbol) return 'Asset is required';
    if (!formData.quantity || parseFloat(formData.quantity) <= 0) return 'Valid quantity is required';
    
    if (formData.orderType === 'limit' && (!formData.limitPrice || parseFloat(formData.limitPrice) <= 0)) {
      return 'Valid limit price is required for limit orders';
    }
    
    if (formData.orderType === 'stop' && (!formData.stopPrice || parseFloat(formData.stopPrice) <= 0)) {
      return 'Valid stop price is required for stop orders';
    }

    if (validation && !validation.valid) {
      return validation.reasons.join(', ');
    }

    return null;
  };

  const submitOrder = async () => {
    const validationError = validateOrderForm();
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
        setSuccess(`${formData.assetType.toUpperCase()} order placed successfully! Order ID: ${result.id}`);
        
        // Reset form
        setFormData({
          symbol: '',
          assetType: AssetType.STOCK,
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
        
        setSelectedAsset(null);
        setShowAssetSelector(true);
        setOrderPreview(null);
        setValidation(null);
        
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

  const getAssetSpecificFields = () => {
    switch (formData.assetType) {
      case AssetType.OPTION:
        return (
          <Alert severity="info" sx={{ mb: 2 }}>
            <Typography variant="body2">
              <strong>Option Trading:</strong> Each contract represents 100 shares. 
              Expiration and strike price are already set for the selected option.
            </Typography>
          </Alert>
        );
      
      case AssetType.CRYPTO:
        return (
          <Alert severity="warning" sx={{ mb: 2 }}>
            <Typography variant="body2">
              <strong>Crypto Trading:</strong> 24/7 market with higher volatility. 
              Minimum order value may apply.
            </Typography>
          </Alert>
        );
      
      default:
        return null;
    }
  };

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(value);
  };

  if (showAssetSelector) {
    return (
      <Box>
        <AssetSelector
          onAssetSelect={setSelectedAsset}
          selectedAssetType={formData.assetType}
          onAssetTypeChange={(assetType) => handleInputChange('assetType', assetType)}
        />
        {selectedAsset && (
          <Box sx={{ mt: 2, textAlign: 'center' }}>
            <Button
              variant="contained"
              onClick={() => setShowAssetSelector(false)}
            >
              Continue with {selectedAsset.symbol}
            </Button>
          </Box>
        )}
      </Box>
    );
  }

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

      {/* Selected Asset Info */}
      {selectedAsset && (
        <Card sx={{ mb: 2 }}>
          <CardContent>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Box>
                <Typography variant="h6">
                  {selectedAsset.symbol} - {selectedAsset.name}
                </Typography>
                <Box sx={{ display: 'flex', gap: 1, mt: 1 }}>
                  <Chip label={selectedAsset.asset_type.toUpperCase()} color="primary" size="small" />
                  {selectedAsset.exchange && (
                    <Chip label={selectedAsset.exchange} variant="outlined" size="small" />
                  )}
                  {selectedAsset.sector && (
                    <Chip label={selectedAsset.sector} variant="outlined" size="small" />
                  )}
                </Box>
              </Box>
              <Box sx={{ textAlign: 'right' }}>
                <Typography variant="h6">
                  {formatCurrency(selectedAsset.last_price || 0)}
                </Typography>
                {selectedAsset.change && (
                  <Typography
                    variant="body2"
                    color={selectedAsset.change >= 0 ? 'success.main' : 'error.main'}
                  >
                    {selectedAsset.change >= 0 ? '+' : ''}{selectedAsset.change.toFixed(2)} 
                    ({selectedAsset.change_percent?.toFixed(2)}%)
                  </Typography>
                )}
              </Box>
              <Button
                variant="outlined"
                size="small"
                onClick={() => setShowAssetSelector(true)}
              >
                Change Asset
              </Button>
            </Box>
          </CardContent>
        </Card>
      )}

      {getAssetSpecificFields()}

      <Grid container spacing={3}>
        {/* Order Form */}
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                {formData.assetType.charAt(0).toUpperCase() + formData.assetType.slice(1)} Order
              </Typography>

              <Grid container spacing={2}>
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
                    label={`Quantity ${formData.assetType === AssetType.OPTION ? '(Contracts)' : ''}`}
                    type="number"
                    value={formData.quantity}
                    onChange={(e) => handleInputChange('quantity', e.target.value)}
                    inputProps={{ 
                      min: 0, 
                      step: formData.assetType === AssetType.CRYPTO ? 0.00000001 : 1 
                    }}
                    helperText={validation?.min_quantity ? `Min: ${validation.min_quantity}` : ''}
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
              </Grid>
            </CardContent>
          </Card>
        </Grid>

        {/* Order Preview */}
        <Grid item xs={12} md={6}>
          {validation && (
            <Card sx={{ mb: 2 }}>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  Validation Status
                </Typography>
                
                {validation.valid ? (
                  <Alert severity="success">
                    <Typography variant="body2">
                      Order validation passed
                    </Typography>
                  </Alert>
                ) : (
                  <Alert severity="error">
                    <Typography variant="body2">
                      {validation.reasons.join(', ')}
                    </Typography>
                  </Alert>
                )}

                {validation.reasons.length > 0 && validation.valid && (
                  <Alert severity="warning" sx={{ mt: 1 }}>
                    <Typography variant="body2">
                      Warnings: {validation.reasons.join(', ')}
                    </Typography>
                  </Alert>
                )}
              </CardContent>
            </Card>
          )}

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

                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                    <Typography variant="body2">Margin Required:</Typography>
                    <Typography variant="body2">
                      {formatCurrency(orderPreview.marginRequired)}
                    </Typography>
                  </Box>

                  <Divider sx={{ my: 1 }} />

                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                    <Typography variant="body2" fontWeight="bold">Total Cost:</Typography>
                    <Typography variant="body2" fontWeight="bold">
                      {formatCurrency(orderPreview.estimatedCost)}
                    </Typography>
                  </Box>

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
                  disabled={loading || !validation?.valid}
                  startIcon={<Send />}
                  color={formData.side === 'buy' ? 'success' : 'error'}
                >
                  {loading ? 'Placing Order...' : 
                   `${formData.side.toUpperCase()} ${formData.quantity} ${formData.symbol} ${formData.assetType.toUpperCase()}`}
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

export { MultiAssetOrderEntry };
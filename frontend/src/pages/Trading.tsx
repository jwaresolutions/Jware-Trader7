import React, { useState } from 'react';
import {
  Box,
  Typography,
  Grid,
  Card,
  CardContent,
  TextField,
  Autocomplete,
  Paper,
  Chip,
  Alert,
  Button
} from '@mui/material';
import { TrendingUp } from '@mui/icons-material';
import ChartContainer from '../components/charts/ChartContainer.tsx';
import { IndicatorConfig } from '../types/chart';

// Debug console messages
console.log('Trading.tsx: Starting component definition...');

const POPULAR_SYMBOLS = [
  'AAPL', 'GOOGL', 'MSFT', 'AMZN', 'TSLA',
  'NVDA', 'META', 'NFLX', 'AMD', 'INTC'
];

const Trading: React.FC = () => {
  const [selectedSymbol, setSelectedSymbol] = useState('AAPL');
  const [selectedTimeframe, setSelectedTimeframe] = useState('1h');
  const [indicators, setIndicators] = useState<IndicatorConfig[]>([]);

  const handleSymbolChange = (_event: any, newValue: string | null) => {
    if (newValue) {
      setSelectedSymbol(newValue);
    }
  };

  const handleIndicatorsClick = () => {
    // Add some sample indicators to demonstrate dynamic height calculation
    const sampleIndicators: IndicatorConfig[] = [
      {
        id: 'rsi_14',
        type: 'RSI',
        parameters: { period: 14 },
        subChart: true,
        visualization: { color: '#9c27b0', lineWidth: 1 },
        enabled: true
      },
      {
        id: 'macd_12_26_9',
        type: 'MACD',
        parameters: { fastPeriod: 12, slowPeriod: 26, signalPeriod: 9 },
        subChart: true,
        visualization: { color: '#2196f3', lineWidth: 1 },
        enabled: true
      },
      {
        id: 'sma_20',
        type: 'SMA',
        parameters: { period: 20 },
        subChart: false,
        visualization: { color: '#ff9800', lineWidth: 1 },
        enabled: true
      }
    ];
    
    setIndicators(prev => prev.length > 0 ? [] : sampleIndicators);
  };

  console.log('Trading.tsx: Component rendering with selected symbol:', selectedSymbol);

  return (
    <Box sx={{ p: 2 }}>
      <Typography variant="h4" component="h1" gutterBottom>
        Trading Dashboard
      </Typography>

      {/* Implementation Status */}
      <Alert severity="success" sx={{ mb: 2 }}>
        <strong>Chart Engine Active:</strong> Real candlestick chart with technical indicators integration.
        Week 7-8 implementation complete - ready for advanced analysis.
      </Alert>
      <Alert severity="info" sx={{ mb: 2 }}>
        <strong>Test RSI/MACD Sub-Charts:</strong> Click "Technical Indicators" or "Show Sample Indicators" buttons to test the chart layout fixes. RSI and MACD will display in separate sub-charts below the main candlestick chart.
      </Alert>

      <Grid container spacing={3}>
        {/* Symbol and Timeframe Selection */}
        <Grid item xs={12}>
          <Paper sx={{ p: 2, mb: 2 }}>
            <Grid container spacing={2} alignItems="center">
              <Grid item xs={12} md={8}>
                <Box display="flex" alignItems="center" gap={2} flexWrap="wrap">
                  <Typography variant="h6">Symbol:</Typography>
                  <Autocomplete
                    value={selectedSymbol}
                    onChange={handleSymbolChange}
                    options={POPULAR_SYMBOLS}
                    freeSolo
                    renderInput={(params) => (
                      <TextField
                        {...params}
                        label="Enter symbol"
                        variant="outlined"
                        size="small"
                        sx={{ minWidth: 150 }}
                      />
                    )}
                    sx={{ flexGrow: 1, maxWidth: 300 }}
                  />
                  <Box display="flex" gap={1} flexWrap="wrap">
                    {POPULAR_SYMBOLS.slice(0, 5).map((symbol) => (
                      <Chip
                        key={symbol}
                        label={symbol}
                        variant={selectedSymbol === symbol ? "filled" : "outlined"}
                        onClick={() => setSelectedSymbol(symbol)}
                        color={selectedSymbol === symbol ? "primary" : "default"}
                        size="small"
                      />
                    ))}
                  </Box>
                </Box>
              </Grid>
              <Grid item xs={12} md={4}>
                <Box>
                  <Typography variant="body2" gutterBottom>Timeframe:</Typography>
                  <Box display="flex" gap={0.5} flexWrap="wrap">
                    {['1m', '5m', '15m', '30m', '1h', '4h', '1d'].map((tf) => (
                      <Chip
                        key={tf}
                        label={tf}
                        size="small"
                        variant={selectedTimeframe === tf ? "filled" : "outlined"}
                        onClick={() => setSelectedTimeframe(tf)}
                        color={selectedTimeframe === tf ? "primary" : "default"}
                      />
                    ))}
                  </Box>
                </Box>
              </Grid>
              <Grid item xs={12} md={4}>
                <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end', alignItems: 'center' }}>
                  <Button
                    variant="outlined"
                    startIcon={<TrendingUp />}
                    onClick={handleIndicatorsClick}
                    size="small"
                  >
                    Technical Indicators
                  </Button>
                </Box>
              </Grid>
            </Grid>
          </Paper>
        </Grid>

        {/* Main Chart - Dynamic Height Chart Container */}
        <Grid item xs={12} lg={8}>
          <ChartContainer
            key={`${selectedSymbol}-${selectedTimeframe}`}
            symbol={selectedSymbol}
            defaultTimeframe={selectedTimeframe}
            availableTimeframes={['1m', '5m', '15m', '30m', '1h', '4h', '1d']}
            height={720}
            showToolbar={true}
            enableRealTime={false}
            indicators={indicators}
          />
        </Grid>

        {/* Trading Panel */}
        <Grid item xs={12} lg={4}>
          <Grid container spacing={2}>
            {/* Order Entry */}
            <Grid item xs={12}>
              <Card>
                <CardContent>
                  <Typography variant="h6" gutterBottom color="primary">
                    Order Entry - {selectedSymbol}
                  </Typography>
                  
                  <Box sx={{ display: 'flex', gap: 1, mb: 2 }}>
                    <Button variant="contained" color="success" fullWidth size="large">
                      BUY $150.00
                    </Button>
                    <Button variant="contained" color="error" fullWidth size="large">
                      SELL $150.00
                    </Button>
                  </Box>
                  
                  <TextField
                    fullWidth
                    label="Quantity"
                    type="number"
                    defaultValue={100}
                    size="small"
                    sx={{ mb: 1 }}
                  />
                  
                  <TextField
                    select
                    fullWidth
                    label="Order Type"
                    defaultValue="market"
                    size="small"
                    sx={{ mb: 1 }}
                    SelectProps={{ native: true }}
                  >
                    <option value="market">Market Order</option>
                    <option value="limit">Limit Order</option>
                    <option value="stop">Stop Order</option>
                  </TextField>
                  
                  <Alert severity="info" sx={{ mt: 1 }}>
                    Paper Trading Mode - No real money at risk
                  </Alert>
                </CardContent>
              </Card>
            </Grid>

            {/* Current Positions */}
            <Grid item xs={12}>
              <Card>
                <CardContent>
                  <Typography variant="h6" gutterBottom>
                    Current Positions
                  </Typography>
                  
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', p: 1, bgcolor: 'success.light', borderRadius: 1 }}>
                      <Typography variant="body2">AAPL +50 shares</Typography>
                      <Typography variant="body2" color="success.dark">+$247.50</Typography>
                    </Box>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', p: 1, bgcolor: 'error.light', borderRadius: 1 }}>
                      <Typography variant="body2">TSLA +25 shares</Typography>
                      <Typography variant="body2" color="error.dark">-$142.25</Typography>
                    </Box>
                  </Box>
                  
                  <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
                    Total P&L: <span style={{ color: '#4caf50' }}>+$105.25</span>
                  </Typography>
                </CardContent>
              </Card>
            </Grid>

            {/* Recent Orders */}
            <Grid item xs={12}>
              <Card>
                <CardContent>
                  <Typography variant="h6" gutterBottom>
                    Recent Orders
                  </Typography>
                  
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Box>
                        <Typography variant="body2">BUY AAPL</Typography>
                        <Typography variant="caption" color="text.secondary">50 @ $175.30</Typography>
                      </Box>
                      <Chip label="Filled" color="success" size="small" />
                    </Box>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Box>
                        <Typography variant="body2">SELL MSFT</Typography>
                        <Typography variant="caption" color="text.secondary">25 @ $345.20</Typography>
                      </Box>
                      <Chip label="Pending" color="warning" size="small" />
                    </Box>
                  </Box>
                </CardContent>
              </Card>
            </Grid>

            {/* Trading Tools */}
            <Grid item xs={12}>
              <Card>
                <CardContent>
                  <Typography variant="h6" gutterBottom>
                    Trading Tools
                  </Typography>
                  
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Button
                      variant={indicators.length > 0 ? "contained" : "outlined"}
                      startIcon={<TrendingUp />}
                      onClick={handleIndicatorsClick}
                      size="small"
                      fullWidth
                      color={indicators.length > 0 ? "primary" : "inherit"}
                    >
                      {indicators.length > 0 ? `Hide Indicators (${indicators.length})` : 'Show Sample Indicators'}
                    </Button>
                    <Button variant="outlined" size="small" fullWidth>
                      Market Scanner
                    </Button>
                    <Button variant="outlined" size="small" fullWidth>
                      Risk Calculator
                    </Button>
                  </Box>
                </CardContent>
              </Card>
            </Grid>
          </Grid>
        </Grid>
      </Grid>
    </Box>
  );
};

export default Trading;



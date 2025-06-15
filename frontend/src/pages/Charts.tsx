import React, { useState, useCallback } from 'react';
import {
  Box,
  Typography,
  Alert,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  TextField,
  Autocomplete,
} from '@mui/material';
import { v4 as uuidv4 } from 'uuid';
import ChartGrid from '../components/charts/ChartGrid.tsx';
import { ChartConfig, MarketType, TimeframeOption, AggregationType, ChartLayoutSettings } from '../types/chart';

// Default symbols for each market
const DEFAULT_SYMBOLS = {
  NASDAQ: 'AAPL',
  CRYPTO: 'BTCUSD',
};

const AVAILABLE_SYMBOLS = {
  NASDAQ: ['AAPL', 'GOOGL', 'MSFT', 'AMZN', 'TSLA', 'NVDA', 'META', 'NFLX', 'AMD', 'INTC'],
  CRYPTO: ['BTCUSD', 'ETHUSD', 'ADAUSD', 'SOLUSD', 'MATICUSD', 'DOGEUSD', 'LTCUSD', 'LINKUSD'],
};

const TIMEFRAMES = {
  NASDAQ: ['1min', '5min', '15min', '30min', '1hour', '4hour', '1day'] as TimeframeOption[],
  CRYPTO: ['1sec', '10sec', '1min', '5min', '15min', '30min', '1hour', '4hour', '1day'] as TimeframeOption[],
};

const Charts: React.FC = () => {
  // Create initial chart
  const createInitialChart = (): ChartConfig => ({
    id: uuidv4(),
    symbol: 'AAPL',
    market: 'NASDAQ',
    timeframe: '1hour',
    aggregation: 'time',
    indicators: [],
    isFullscreen: false,
    customHeight: undefined,
  });

  const [layoutSettings, setLayoutSettings] = useState<ChartLayoutSettings>({
    columns: 1, // Default to 1 column
    charts: [createInitialChart()], // Start with at least one chart
    adaptiveSpacing: true,
    maintainAspectRatio: true,
  });

  const [showAddChartDialog, setShowAddChartDialog] = useState(false);
  const [newChartSettings, setNewChartSettings] = useState<{
    market: MarketType;
    symbol: string;
    timeframe: TimeframeOption;
    aggregation: AggregationType;
  }>({
    market: 'NASDAQ',
    symbol: 'AAPL',
    timeframe: '1hour',
    aggregation: 'time',
  });

  const createNewChart = useCallback((settings: typeof newChartSettings): ChartConfig => {
    return {
      id: uuidv4(),
      symbol: settings.symbol,
      market: settings.market,
      timeframe: settings.timeframe,
      aggregation: settings.aggregation,
      indicators: [],
      isFullscreen: false,
      customHeight: undefined, // Start with default height
    };
  }, []);

  const handleAddChart = useCallback(() => {
    setShowAddChartDialog(true);
  }, []);

  const handleAddChartConfirm = useCallback(() => {
    const newChart = createNewChart(newChartSettings);
    setLayoutSettings(prev => ({
      ...prev,
      charts: [...prev.charts, newChart],
    }));
    setShowAddChartDialog(false);
    
    // Reset to defaults for next chart
    setNewChartSettings({
      market: 'NASDAQ',
      symbol: 'AAPL',
      timeframe: '1hour',
      aggregation: 'time',
    });
  }, [newChartSettings, createNewChart]);

  const handleAddChartCancel = useCallback(() => {
    setShowAddChartDialog(false);
    // Reset to defaults
    setNewChartSettings({
      market: 'NASDAQ',
      symbol: 'AAPL',
      timeframe: '1hour',
      aggregation: 'time',
    });
  }, []);

  const handleRemoveChart = useCallback((chartId: string) => {
    setLayoutSettings(prev => {
      // Prevent removing the last chart - always keep at least one
      if (prev.charts.length <= 1) {
        return prev;
      }
      return {
        ...prev,
        charts: prev.charts.filter(chart => chart.id !== chartId),
      };
    });
  }, []);

  const handleUpdateChart = useCallback((chartId: string, updates: Partial<ChartConfig>) => {
    setLayoutSettings(prev => ({
      ...prev,
      charts: prev.charts.map(chart =>
        chart.id === chartId ? { ...chart, ...updates } : chart
      ),
    }));
  }, []);

  const handleColumnsChange = useCallback((columns: number) => {
    setLayoutSettings(prev => ({
      ...prev,
      columns,
    }));
  }, []);

  const handleMarketChange = useCallback((market: MarketType) => {
    const defaultSymbol = DEFAULT_SYMBOLS[market];
    const availableTimeframes = TIMEFRAMES[market];
    const currentTimeframe = newChartSettings.timeframe;
    const validTimeframe = availableTimeframes.includes(currentTimeframe) 
      ? currentTimeframe 
      : availableTimeframes[4]; // Default to 5th option (usually 1hour)

    setNewChartSettings(prev => ({
      ...prev,
      market,
      symbol: defaultSymbol,
      timeframe: validTimeframe,
    }));
  }, [newChartSettings.timeframe]);

  const availableSymbols = AVAILABLE_SYMBOLS[newChartSettings.market];
  const availableTimeframes = TIMEFRAMES[newChartSettings.market];

  return (
    <Box sx={{ width: '100%', height: '100vh', display: 'flex', flexDirection: 'column' }}>
      {/* Page Header */}
      <Box sx={{ p: 2, borderBottom: 1, borderColor: 'divider' }}>
        <Typography variant="h4" component="h1" gutterBottom>
          Trading Charts
        </Typography>
        <Alert severity="success" sx={{ mt: 1 }}>
          <strong>Charts Fixed!</strong> The chart display issue has been resolved. You can now add and view multiple charts with various symbols and timeframes.
        </Alert>
        <Alert severity="info" sx={{ mt: 1 }}>
          <strong>Test RSI/MACD Sub-Charts:</strong> Add a chart, then click the chart indicators button (📊) to add RSI and MACD indicators. The sub-charts will display below the main candlestick chart with proper height calculations.
        </Alert>
        <Alert severity="info" sx={{ mt: 1 }}>
          <strong>🆕 Manual Height Adjustment:</strong> You can now customize chart heights! Click the height adjustment button (📏) on any chart or access it via the chart menu. Choose from presets (Small, Medium, Large, X-Large) or set a custom height. Perfect for charts with sub-indicators that need more space!
        </Alert>
      </Box>

      {/* Chart Grid */}
      <Box sx={{ flex: 1, overflow: 'auto' }}>
        <ChartGrid
          columns={layoutSettings.columns}
          charts={layoutSettings.charts}
          onAddChart={handleAddChart}
          onRemoveChart={handleRemoveChart}
          onUpdateChart={handleUpdateChart}
          onColumnsChange={handleColumnsChange}
        />
      </Box>

      {/* Add Chart Dialog */}
      <Dialog open={showAddChartDialog} onClose={handleAddChartCancel} maxWidth="sm" fullWidth>
        <DialogTitle>Add New Chart</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
            {/* Market Selection */}
            <FormControl fullWidth>
              <InputLabel>Market</InputLabel>
              <Select
                value={newChartSettings.market}
                label="Market"
                onChange={(e) => handleMarketChange(e.target.value as MarketType)}
              >
                <MenuItem value="NASDAQ">NASDAQ</MenuItem>
                <MenuItem value="CRYPTO">Crypto</MenuItem>
              </Select>
            </FormControl>

            {/* Symbol Selection */}
            <Autocomplete
              value={newChartSettings.symbol}
              onChange={(_, newValue) => setNewChartSettings(prev => ({ ...prev, symbol: newValue || prev.symbol }))}
              options={availableSymbols}
              freeSolo
              renderInput={(params) => (
                <TextField
                  {...params}
                  label="Symbol"
                  placeholder="Enter symbol..."
                />
              )}
            />

            {/* Timeframe Selection */}
            <FormControl fullWidth>
              <InputLabel>Timeframe</InputLabel>
              <Select
                value={newChartSettings.timeframe}
                label="Timeframe"
                onChange={(e) => setNewChartSettings(prev => ({ ...prev, timeframe: e.target.value as TimeframeOption }))}
              >
                {availableTimeframes.map((tf) => (
                  <MenuItem key={tf} value={tf}>
                    {tf}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            {/* Aggregation Type */}
            <FormControl fullWidth>
              <InputLabel>Aggregation</InputLabel>
              <Select
                value={newChartSettings.aggregation}
                label="Aggregation"
                onChange={(e) => setNewChartSettings(prev => ({ ...prev, aggregation: e.target.value as AggregationType }))}
              >
                <MenuItem value="time">Time-based</MenuItem>
                <MenuItem value="tick">Tick-based</MenuItem>
                <MenuItem value="volume">Volume-based</MenuItem>
                <MenuItem value="renko">Price-based (Renko)</MenuItem>
              </Select>
            </FormControl>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleAddChartCancel}>Cancel</Button>
          <Button onClick={handleAddChartConfirm} variant="contained">
            Add Chart
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default Charts;
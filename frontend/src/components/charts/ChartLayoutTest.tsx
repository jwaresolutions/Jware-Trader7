import React from 'react';
import { Box, Button, Typography } from '@mui/material';
import TradingChart from './TradingChart.tsx';
import { ChartDataPoint, IndicatorConfig } from '../../types/chart';
import { Time } from 'lightweight-charts';

// Mock data for testing
const mockData: ChartDataPoint[] = Array.from({ length: 100 }, (_, i) => {
  const basePrice = 100;
  const volatility = 5;
  const trend = i * 0.1;
  const random = (Math.random() - 0.5) * volatility;
  
  const close = basePrice + trend + random;
  const open = close + (Math.random() - 0.5) * 2;
  const high = Math.max(open, close) + Math.random() * 2;
  const low = Math.min(open, close) - Math.random() * 2;
  
  return {
    time: ((Date.now() - (100 - i) * 24 * 60 * 60 * 1000) / 1000) as Time,
    open,
    high,
    low,
    close,
    volume: Math.floor(Math.random() * 1000000),
  };
});

const ChartLayoutTest: React.FC = () => {
  const [indicators, setIndicators] = React.useState<IndicatorConfig[]>([]);

  const addRSI = () => {
    setIndicators(prev => [...prev, {
      id: 'rsi-1',
      type: 'RSI',
      enabled: true,
      subChart: true,
      parameters: { period: 14 },
      visualization: { color: '#9c27b0', lineWidth: 2 }
    }]);
  };

  const addMACD = () => {
    setIndicators(prev => [...prev, {
      id: 'macd-1',
      type: 'MACD',
      enabled: true,
      subChart: true,
      parameters: { fastPeriod: 12, slowPeriod: 26, signalPeriod: 9 },
      visualization: { color: '#2196f3', lineWidth: 2 }
    }]);
  };

  const addSMA = () => {
    setIndicators(prev => [...prev, {
      id: 'sma-1',
      type: 'SMA',
      enabled: true,
      subChart: false,
      parameters: { period: 20 },
      visualization: { color: '#ff9800', lineWidth: 2 }
    }]);
  };

  const clearIndicators = () => {
    setIndicators([]);
  };

  return (
    <Box sx={{ p: 3 }}>
      <Typography variant="h4" gutterBottom>
        Chart Layout Test
      </Typography>
      
      <Box sx={{ mb: 2, display: 'flex', gap: 1, flexWrap: 'wrap' }}>
        <Button variant="contained" onClick={addSMA} size="small">
          Add SMA (Main Chart)
        </Button>
        <Button variant="contained" onClick={addRSI} size="small">
          Add RSI (Sub Chart)
        </Button>
        <Button variant="contained" onClick={addMACD} size="small">
          Add MACD (Sub Chart)
        </Button>
        <Button variant="outlined" onClick={clearIndicators} size="small">
          Clear All
        </Button>
      </Box>

      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Active Indicators: {indicators.length === 0 ? 'None' : indicators.map(ind => ind.type).join(', ')}
      </Typography>

      <Box sx={{ height: 600, border: '2px solid #e0e0e0', borderRadius: 1 }}>
        <TradingChart
          symbol="TEST"
          data={mockData}
          _timeframe="1D"
          height={600}
          indicators={indicators}
        />
      </Box>

      <Box sx={{ mt: 2 }}>
        <Typography variant="h6">Expected Behavior:</Typography>
        <Typography variant="body2" component="div">
          <ul>
            <li>Main chart (candlesticks) should be constrained to its allocated height</li>
            <li>Sub-charts (RSI, MACD) should appear below the main chart</li>
            <li>No overlap between main chart and sub-charts</li>
            <li>Each chart pane should have clear visual separation</li>
          </ul>
        </Typography>
      </Box>
    </Box>
  );
};

export default ChartLayoutTest;
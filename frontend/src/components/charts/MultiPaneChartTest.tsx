import React from 'react';
import { Box, Typography, Paper, Button } from '@mui/material';
import TradingChart from './TradingChart.tsx';
import { ChartDataPoint, IndicatorConfig } from '../../types/chart';

// Generate sample OHLCV data
const generateSampleData = (days: number = 50): ChartDataPoint[] => {
  const data: ChartDataPoint[] = [];
  let basePrice = 150;
  
  for (let i = 0; i < days; i++) {
    const timestamp = Date.now() - (days - i) * 24 * 60 * 60 * 1000;
    const variation = (Math.random() - 0.5) * 10;
    basePrice += variation * 0.1;
    
    const open = basePrice + (Math.random() - 0.5) * 2;
    const close = basePrice + (Math.random() - 0.5) * 2;
    const high = Math.max(open, close) + Math.random() * 2;
    const low = Math.min(open, close) - Math.random() * 2;
    const volume = Math.floor(Math.random() * 1000000) + 100000;
    
    data.push({
      time: Math.floor(timestamp / 1000) as any,
      open: parseFloat(open.toFixed(2)),
      high: parseFloat(high.toFixed(2)),
      low: parseFloat(low.toFixed(2)),
      close: parseFloat(close.toFixed(2)),
      volume,
    });
  }
  
  return data.sort((a, b) => Number(a.time) - Number(b.time));
};

const MultiPaneChartTest: React.FC = () => {
  const [showIndicators, setShowIndicators] = React.useState(false);
  const [sampleData] = React.useState(() => generateSampleData(100));

  // Sample indicators for testing
  const testIndicators: IndicatorConfig[] = [
    {
      id: 'sma_20',
      type: 'SMA',
      parameters: { period: 20 },
      subChart: false,
      visualization: { color: '#2196f3', lineWidth: 2 },
      enabled: true
    },
    {
      id: 'rsi_14',
      type: 'RSI',
      parameters: { period: 14 },
      subChart: true,
      visualization: { color: '#9c27b0', lineWidth: 2 },
      enabled: true
    },
    {
      id: 'macd_default',
      type: 'MACD',
      parameters: { fastPeriod: 12, slowPeriod: 26, signalPeriod: 9 },
      subChart: true,
      visualization: { color: '#ff9800', lineWidth: 2 },
      enabled: true
    }
  ];

  const handleToggleIndicators = () => {
    setShowIndicators(!showIndicators);
    console.log(`🧪 Multi-pane test: ${!showIndicators ? 'Showing' : 'Hiding'} indicators`);
  };

  return (
    <Box sx={{ p: 3 }}>
      <Typography variant="h4" gutterBottom>
        Multi-Pane Chart Test
      </Typography>
      
      <Typography variant="body1" color="text.secondary" sx={{ mb: 2 }}>
        This test verifies that RSI and MACD indicators render in separate sub-chart panes below the main candlestick chart.
      </Typography>

      <Box sx={{ mb: 2 }}>
        <Button
          variant={showIndicators ? "contained" : "outlined"}
          onClick={handleToggleIndicators}
          sx={{ mr: 2 }}
        >
          {showIndicators ? 'Hide Sub-Charts' : 'Show Sub-Charts (RSI + MACD)'}
        </Button>
      </Box>

      <Paper sx={{ mb: 3 }}>
        <TradingChart
          symbol="TEST"
          data={sampleData}
          _timeframe="1h"
          height={600}
          indicators={showIndicators ? testIndicators : []}
          isLoading={false}
        />
      </Paper>

      <Box sx={{ p: 2, bgcolor: 'background.default', borderRadius: 1 }}>
        <Typography variant="h6" gutterBottom>
          Expected Behavior:
        </Typography>
        <Typography variant="body2" component="div">
          <ul>
            <li><strong>Main Chart:</strong> Candlestick chart with blue SMA(20) line overlay</li>
            <li><strong>RSI Sub-Chart:</strong> Purple RSI oscillator (0-100 range) in separate pane below main</li>
            <li><strong>MACD Sub-Chart:</strong> Orange MACD lines and histogram in separate pane below RSI</li>
            <li><strong>Time Sync:</strong> All charts should zoom/pan together</li>
            <li><strong>Layout:</strong> Charts should be vertically stacked with proper spacing</li>
          </ul>
        </Typography>
      </Box>
    </Box>
  );
};

export default MultiPaneChartTest;
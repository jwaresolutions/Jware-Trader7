import React, { useState } from 'react';
import { Box, Typography, Button, Alert, Paper } from '@mui/material';
import ChartContainer from './ChartContainer.tsx';
import { IndicatorConfig } from '../../types/chart';

/**
 * Test component to verify that RSI and MACD sub-charts are fully visible
 * and properly laid out without being cut off or overlapping.
 */
const ChartLayoutFixTest: React.FC = () => {
  const [showIndicators, setShowIndicators] = useState(false);

  // Test indicators - RSI and MACD that should display in sub-charts
  const testIndicators: IndicatorConfig[] = [
    {
      id: 'test_rsi_14',
      type: 'RSI',
      parameters: { period: 14 },
      subChart: true,
      visualization: { color: '#9c27b0', lineWidth: 1 },
      enabled: true
    },
    {
      id: 'test_macd_12_26_9',
      type: 'MACD',
      parameters: { fastPeriod: 12, slowPeriod: 26, signalPeriod: 9 },
      subChart: true,
      visualization: { color: '#2196f3', lineWidth: 1 },
      enabled: true
    },
    {
      id: 'test_sma_20',
      type: 'SMA',
      parameters: { period: 20 },
      subChart: false,
      visualization: { color: '#ff9800', lineWidth: 1 },
      enabled: true
    }
  ];

  const handleToggleIndicators = () => {
    setShowIndicators(!showIndicators);
  };

  return (
    <Box sx={{ p: 3 }}>
      <Typography variant="h4" gutterBottom>
        Chart Layout Fix Test
      </Typography>
      
      <Alert severity="info" sx={{ mb: 2 }}>
        <strong>Test Purpose:</strong> Verify that RSI and MACD sub-charts are fully visible and properly positioned.
        The main chart should not expand to cover sub-charts, and sub-charts should not be cut off.
      </Alert>

      <Paper sx={{ p: 2, mb: 2 }}>
        <Typography variant="h6" gutterBottom>
          Test Instructions:
        </Typography>
        <Typography variant="body2" sx={{ mb: 2 }}>
          1. Click "Show Test Indicators" to add RSI and MACD sub-charts<br/>
          2. Verify that both RSI and MACD charts are fully visible<br/>
          3. Check that the main candlestick chart doesn't cover the sub-charts<br/>
          4. Ensure all charts are properly sized and positioned<br/>
          5. Test scrolling if the container is too small
        </Typography>
        
        <Button 
          variant="contained" 
          onClick={handleToggleIndicators}
          color={showIndicators ? "secondary" : "primary"}
        >
          {showIndicators ? 'Hide Test Indicators' : 'Show Test Indicators'}
        </Button>
      </Paper>

      {/* Test Chart Container */}
      <Paper sx={{ p: 1 }}>
        <Typography variant="h6" sx={{ p: 2 }}>
          Test Chart: AAPL with {showIndicators ? '3 indicators (1 main + 2 sub-charts)' : 'no indicators'}
        </Typography>
        
        <Box sx={{ height: 800, border: '2px solid #e0e0e0', borderRadius: 1 }}>
          <ChartContainer
            key={`test-${showIndicators ? 'with' : 'without'}-indicators`}
            symbol="AAPL"
            defaultTimeframe="1h"
            availableTimeframes={['1m', '5m', '15m', '30m', '1h', '4h', '1d']}
            height={800}
            showToolbar={true}
            enableRealTime={false}
            indicators={showIndicators ? testIndicators : []}
          />
        </Box>
      </Paper>

      {showIndicators && (
        <Alert severity="success" sx={{ mt: 2 }}>
          <strong>Expected Result:</strong> You should see:
          <ul>
            <li>Main candlestick chart at the top with SMA overlay</li>
            <li>RSI sub-chart below the main chart (fully visible, 0-100 scale)</li>
            <li>MACD sub-chart at the bottom (fully visible, with MACD line, signal line, and histogram)</li>
            <li>All charts should be properly sized and none should be cut off</li>
          </ul>
        </Alert>
      )}
    </Box>
  );
};

export default ChartLayoutFixTest;
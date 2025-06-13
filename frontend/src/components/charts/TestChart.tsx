import React from 'react';
import { Box, Typography, Paper } from '@mui/material';
import SimpleTradingChart from './SimpleTradingChart.tsx';
import ImprovedTradingChart from './ImprovedTradingChart.tsx';

const TestChart: React.FC = () => {
  // Generate simple test data
  const generateTestData = () => {
    const data: Array<{
      time: number;
      open: number;
      high: number;
      low: number;
      close: number;
      volume: number;
    }> = [];
    const basePrice = 100;
    const now = Math.floor(Date.now() / 1000);
    
    for (let i = 50; i >= 0; i--) {
      const timestamp = now - (i * 3600); // 1 hour intervals
      const price = basePrice + Math.sin(i / 10) * 10 + (Math.random() - 0.5) * 5;
      const variation = Math.random() * 2;
      
      data.push({
        time: timestamp,
        open: price,
        high: price + variation,
        low: price - variation,
        close: price + (Math.random() - 0.5) * 2,
        volume: Math.floor(Math.random() * 1000000),
      });
    }
    
    return data;
  };

  const testData = generateTestData();

  console.log('TestChart: Generated test data:', {
    count: testData.length,
    first: testData[0],
    last: testData[testData.length - 1]
  });

  return (
    <Box sx={{ p: 2 }}>
      <Typography variant="h5" gutterBottom>
        Chart Test - Simple Implementation
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        This is a minimal working chart implementation to verify the lightweight-charts library is working.
      </Typography>
      
      <Paper sx={{ p: 2, mb: 2 }}>
        <Typography variant="body2">
          <strong>Test Data:</strong> {testData.length} points generated | 
          <strong> Time Range:</strong> {new Date(testData[0].time * 1000).toLocaleString()} to {new Date(testData[testData.length - 1].time * 1000).toLocaleString()}
        </Typography>
      </Paper>

      <SimpleTradingChart
        symbol="TEST-SIMPLE"
        data={testData}
        height={300}
      />
      
      <Box sx={{ mt: 3 }}>
        <Typography variant="h6" gutterBottom>
          Improved Chart Implementation
        </Typography>
        <ImprovedTradingChart
          symbol="TEST-IMPROVED"
          data={testData}
          timeframe="1h"
          height={400}
        />
      </Box>
    </Box>
  );
};

export default TestChart;
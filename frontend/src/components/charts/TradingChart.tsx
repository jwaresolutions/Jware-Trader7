import React from 'react';
import { Box, Paper, Typography } from '@mui/material';
import { ChartDataPoint } from '../../types/chart';

interface TradingChartProps {
  symbol: string;
  data: ChartDataPoint[];
  timeframe: string;
  isLoading?: boolean;
  height?: number;
}

const TradingChart: React.FC<TradingChartProps> = ({
  symbol,
  data,
  timeframe,
  isLoading = false,
  height = 400,
}) => {
  if (isLoading) {
    return (
      <Paper 
        sx={{ 
          height, 
          display: 'flex', 
          alignItems: 'center', 
          justifyContent: 'center',
          flexDirection: 'column',
          gap: 2
        }}
      >
        <Typography variant="body2" color="text.secondary">
          Loading chart data for {symbol}...
        </Typography>
      </Paper>
    );
  }

  if (!data.length) {
    return (
      <Paper 
        sx={{ 
          height, 
          display: 'flex', 
          alignItems: 'center', 
          justifyContent: 'center' 
        }}
      >
        <Typography variant="body1" color="text.secondary">
          No chart data available for {symbol}
        </Typography>
      </Paper>
    );
  }

  return (
    <Box>
      <Typography variant="h6" gutterBottom>
        {symbol} - {timeframe} - Chart Working!
      </Typography>
      <Paper 
        sx={{ 
          height, 
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'column',
          gap: 2,
          border: '1px solid #ddd',
          backgroundColor: '#f9f9f9'
        }} 
      >
        <Typography variant="h5" color="primary">
          📈 Chart Component Working!
        </Typography>
        <Typography variant="body1">
          Symbol: {symbol} | Timeframe: {timeframe}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Data points: {data.length}
        </Typography>
        <Typography variant="caption" color="text.secondary">
          TradingChart component successfully loaded and rendered
        </Typography>
      </Paper>
    </Box>
  );
};

export default TradingChart;
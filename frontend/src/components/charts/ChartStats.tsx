import React from 'react';
import { Box, Typography, Chip, Grid, Paper } from '@mui/material';
import { ChartDataPoint } from '../../types/chart';

interface ChartStatsProps {
  data: ChartDataPoint[];
  symbol: string;
}

const ChartStats: React.FC<ChartStatsProps> = ({ data, symbol }) => {
  if (!data || data.length === 0) {
    return null;
  }

  // Calculate statistics
  const currentPrice = data[data.length - 1]?.close || 0;
  const openPrice = data[0]?.open || 0;
  const change = currentPrice - openPrice;
  const changePercent = openPrice > 0 ? (change / openPrice) * 100 : 0;

  const prices = data.map(d => d.close);
  const volumes = data.map(d => d.volume || 0).filter(v => v > 0);
  
  const high24h = Math.max(...data.map(d => d.high));
  const low24h = Math.min(...data.map(d => d.low));
  const avgVolume = volumes.length > 0 ? volumes.reduce((a, b) => a + b, 0) / volumes.length : 0;
  
  // Volatility calculation (standard deviation of returns)
  const returns: number[] = [];
  for (let i = 1; i < prices.length; i++) {
    if (prices[i - 1] > 0) {
      returns.push((prices[i] - prices[i - 1]) / prices[i - 1]);
    }
  }
  const avgReturn = returns.length > 0 ? returns.reduce((a, b) => a + b, 0) / returns.length : 0;
  const variance = returns.length > 0 ? returns.reduce((acc, ret) => acc + Math.pow(ret - avgReturn, 2), 0) / returns.length : 0;
  const volatility = Math.sqrt(variance) * 100;

  const formatNumber = (num: number, decimals: number = 2) => {
    if (num >= 1_000_000) {
      return `${(num / 1_000_000).toFixed(1)}M`;
    } else if (num >= 1_000) {
      return `${(num / 1_000).toFixed(1)}K`;
    }
    return num.toFixed(decimals);
  };

  const formatPrice = (price: number) => {
    if (price < 1) return price.toFixed(6);
    if (price < 10) return price.toFixed(4);
    if (price < 100) return price.toFixed(3);
    return price.toFixed(2);
  };

  return (
    <Paper sx={{ p: 2, mb: 1.5, bgcolor: 'background.default' }}>
      <Typography variant="subtitle1" sx={{ mb: 1.5, fontSize: '0.95rem', fontWeight: 600 }}>
        {symbol} Statistics
      </Typography>
      
      <Grid container spacing={1.5}>
        <Grid item xs={12} sm={6} md={3}>
          <Box>
            <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem' }}>
              Current Price
            </Typography>
            <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
              ${formatPrice(currentPrice)}
            </Typography>
          </Box>
        </Grid>
        
        <Grid item xs={12} sm={6} md={3}>
          <Box>
            <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem' }}>
              24h Change
            </Typography>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
              <Typography
                variant="subtitle2"
                color={change >= 0 ? 'success.main' : 'error.main'}
                sx={{ fontWeight: 600 }}
              >
                {change >= 0 ? '+' : ''}${formatPrice(change)}
              </Typography>
              <Chip
                label={`${changePercent >= 0 ? '+' : ''}${changePercent.toFixed(2)}%`}
                size="small"
                color={changePercent >= 0 ? 'success' : 'error'}
                sx={{ height: 20, fontSize: '0.7rem' }}
              />
            </Box>
          </Box>
        </Grid>
        
        <Grid item xs={12} sm={6} md={2}>
          <Box>
            <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem' }}>
              24h Range
            </Typography>
            <Typography variant="body2" sx={{ fontSize: '0.8rem' }}>
              ${formatPrice(low24h)} - ${formatPrice(high24h)}
            </Typography>
          </Box>
        </Grid>
        
        <Grid item xs={12} sm={6} md={2}>
          <Box>
            <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem' }}>
              Avg Volume
            </Typography>
            <Typography variant="body2" sx={{ fontSize: '0.8rem' }}>
              {formatNumber(avgVolume)}
            </Typography>
          </Box>
        </Grid>
        
        <Grid item xs={6} md={1}>
          <Box>
            <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem' }}>
              Volatility
            </Typography>
            <Typography variant="body2" sx={{ fontSize: '0.8rem' }}>
              {volatility.toFixed(2)}%
            </Typography>
          </Box>
        </Grid>
        
        <Grid item xs={6} md={1}>
          <Box>
            <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem' }}>
              Points
            </Typography>
            <Typography variant="body2" sx={{ fontSize: '0.8rem' }}>
              {data.length}
            </Typography>
          </Box>
        </Grid>
      </Grid>
    </Paper>
  );
};

export default ChartStats;
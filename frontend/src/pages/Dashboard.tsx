import React from 'react';
import {
  Box,
  Grid,
  Card,
  CardContent,
  Typography,
  Avatar,
  Stack,
  Chip,
  LinearProgress,
  IconButton,
  Divider,
} from '@mui/material';
import {
  TrendingUp,
  AccountBalanceWallet,
  ShowChart,
  Assessment,
  MoreVert,
  ArrowUpward,
  ArrowDownward,
} from '@mui/icons-material';
import { useSelector } from 'react-redux';
import { RootState } from '../store/store';

interface MetricCardProps {
  title: string;
  value: string;
  change: string;
  changeType: 'positive' | 'negative' | 'neutral';
  icon: React.ReactElement;
  color: string;
}

const MetricCard: React.FC<MetricCardProps> = ({
  title,
  value,
  change,
  changeType,
  icon,
  color,
}) => {
  const getChangeColor = () => {
    switch (changeType) {
      case 'positive':
        return 'success.main';
      case 'negative':
        return 'error.main';
      default:
        return 'text.secondary';
    }
  };

  const getChangeIcon = () => {
    switch (changeType) {
      case 'positive':
        return <ArrowUpward fontSize="small" />;
      case 'negative':
        return <ArrowDownward fontSize="small" />;
      default:
        return null;
    }
  };

  return (
    <Card sx={{ height: '100%' }}>
      <CardContent>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
          <Avatar sx={{ bgcolor: color, width: 48, height: 48 }}>
            {icon}
          </Avatar>
          <IconButton size="small">
            <MoreVert />
          </IconButton>
        </Box>
        
        <Typography variant="h4" component="div" gutterBottom>
          {value}
        </Typography>
        
        <Typography variant="body2" color="text.secondary" gutterBottom>
          {title}
        </Typography>
        
        <Box sx={{ display: 'flex', alignItems: 'center', mt: 1 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', color: getChangeColor() }}>
            {getChangeIcon()}
            <Typography variant="body2" sx={{ ml: 0.5 }}>
              {change}
            </Typography>
          </Box>
        </Box>
      </CardContent>
    </Card>
  );
};

interface WatchlistItemProps {
  symbol: string;
  name: string;
  price: string;
  change: string;
  changePercent: string;
  isPositive: boolean;
}

const WatchlistItem: React.FC<WatchlistItemProps> = ({
  symbol,
  name,
  price,
  change,
  changePercent,
  isPositive,
}) => {
  return (
    <Box sx={{ py: 1.5, px: 2, '&:hover': { bgcolor: 'action.hover' } }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Box>
          <Typography variant="body1" fontWeight="medium">
            {symbol}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {name}
          </Typography>
        </Box>
        
        <Box sx={{ textAlign: 'right' }}>
          <Typography variant="body1" fontWeight="medium">
            ${price}
          </Typography>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end' }}>
            <Typography
              variant="caption"
              sx={{ color: isPositive ? 'success.main' : 'error.main' }}
            >
              {isPositive ? '+' : ''}{change} ({changePercent}%)
            </Typography>
          </Box>
        </Box>
      </Box>
    </Box>
  );
};

const Dashboard: React.FC = () => {
  const { user } = useSelector((state: RootState) => state.auth);

  // Mock data for demonstration
  const metrics = [
    {
      title: 'Portfolio Value',
      value: '$124,567.89',
      change: '+2.3%',
      changeType: 'positive' as const,
      icon: <AccountBalanceWallet />,
      color: '#1976d2',
    },
    {
      title: 'Today\'s P&L',
      value: '+$1,234.56',
      change: '+0.98%',
      changeType: 'positive' as const,
      icon: <TrendingUp />,
      color: '#2e7d32',
    },
    {
      title: 'Active Positions',
      value: '12',
      change: '+2',
      changeType: 'positive' as const,
      icon: <ShowChart />,
      color: '#ed6c02',
    },
    {
      title: 'Win Rate',
      value: '68.5%',
      change: '+1.2%',
      changeType: 'positive' as const,
      icon: <Assessment />,
      color: '#9c27b0',
    },
  ];

  const watchlistData = [
    { symbol: 'AAPL', name: 'Apple Inc.', price: '184.50', change: '+2.15', changePercent: '+1.18', isPositive: true },
    { symbol: 'GOOGL', name: 'Alphabet Inc.', price: '142.73', change: '-0.87', changePercent: '-0.60', isPositive: false },
    { symbol: 'MSFT', name: 'Microsoft Corp.', price: '378.85', change: '+4.22', changePercent: '+1.13', isPositive: true },
    { symbol: 'TSLA', name: 'Tesla Inc.', price: '248.42', change: '-3.18', changePercent: '-1.26', isPositive: false },
    { symbol: 'NVDA', name: 'NVIDIA Corp.', price: '875.28', change: '+12.45', changePercent: '+1.44', isPositive: true },
  ];

  const recentTrades = [
    { symbol: 'AAPL', action: 'BUY', quantity: 100, price: '182.35', time: '10:30 AM' },
    { symbol: 'GOOGL', action: 'SELL', quantity: 50, price: '143.60', time: '09:45 AM' },
    { symbol: 'MSFT', action: 'BUY', quantity: 75, price: '374.63', time: '09:15 AM' },
  ];

  return (
    <Box sx={{ flexGrow: 1 }}>
      {/* Welcome Section */}
      <Box sx={{ mb: 3 }}>
        <Typography variant="h4" component="h1" gutterBottom>
          Welcome back, {(user as any)?.name || 'Trader'}!
        </Typography>
        <Typography variant="body1" color="text.secondary">
          Here's what's happening with your portfolio today.
        </Typography>
      </Box>

      {/* Metrics Cards */}
      <Grid container spacing={3} sx={{ mb: 3 }}>
        {metrics.map((metric, index) => (
          <Grid item xs={12} sm={6} md={3} key={index}>
            <MetricCard {...metric} />
          </Grid>
        ))}
      </Grid>

      <Grid container spacing={3}>
        {/* Watchlist */}
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                <Typography variant="h6" component="h2">
                  Watchlist
                </Typography>
                <Chip label="Live" color="success" size="small" />
              </Box>
              
              <Box sx={{ mt: 2 }}>
                {watchlistData.map((item, index) => (
                  <Box key={item.symbol}>
                    <WatchlistItem {...item} />
                    {index < watchlistData.length - 1 && <Divider />}
                  </Box>
                ))}
              </Box>
            </CardContent>
          </Card>
        </Grid>

        {/* Recent Activity */}
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" component="h2" gutterBottom>
                Recent Activity
              </Typography>
              
              <Stack spacing={2} sx={{ mt: 2 }}>
                {recentTrades.map((trade, index) => (
                  <Box
                    key={index}
                    sx={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      p: 2,
                      bgcolor: 'background.default',
                      borderRadius: 1,
                    }}
                  >
                    <Box>
                      <Typography variant="body1" fontWeight="medium">
                        {trade.action} {trade.quantity} {trade.symbol}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        @ ${trade.price} • {trade.time}
                      </Typography>
                    </Box>
                    
                    <Chip
                      label={trade.action}
                      color={trade.action === 'BUY' ? 'success' : 'error'}
                      size="small"
                    />
                  </Box>
                ))}
              </Stack>
            </CardContent>
          </Card>
        </Grid>

        {/* Portfolio Allocation */}
        <Grid item xs={12}>
          <Card>
            <CardContent>
              <Typography variant="h6" component="h2" gutterBottom>
                Portfolio Allocation
              </Typography>
              
              <Grid container spacing={2} sx={{ mt: 1 }}>
                {[
                  { name: 'Technology', value: 45, color: '#1976d2' },
                  { name: 'Healthcare', value: 20, color: '#2e7d32' },
                  { name: 'Finance', value: 15, color: '#ed6c02' },
                  { name: 'Consumer', value: 12, color: '#9c27b0' },
                  { name: 'Cash', value: 8, color: '#757575' },
                ].map((sector) => (
                  <Grid item xs={12} sm={6} md={4} key={sector.name}>
                    <Box sx={{ mb: 1 }}>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                        <Typography variant="body2">{sector.name}</Typography>
                        <Typography variant="body2" fontWeight="medium">{sector.value}%</Typography>
                      </Box>
                      <LinearProgress
                        variant="determinate"
                        value={sector.value}
                        sx={{
                          height: 8,
                          borderRadius: 4,
                          '& .MuiLinearProgress-bar': {
                            backgroundColor: sector.color,
                          },
                        }}
                      />
                    </Box>
                  </Grid>
                ))}
              </Grid>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
};

export default Dashboard;
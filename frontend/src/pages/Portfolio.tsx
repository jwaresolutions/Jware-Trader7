import React, { useState, useMemo } from 'react';
import {
  Box,
  Typography,
  Card,
  CardContent,
  Grid,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Chip,
  LinearProgress,
  Alert,
  Tabs,
  Tab,
  IconButton,
  Tooltip,
} from '@mui/material';
import {
  TrendingUp as TrendingUpIcon,
  TrendingDown as TrendingDownIcon,
  AccountBalance as AccountBalanceIcon,
  Assessment as AssessmentIcon,
  Timeline as TimelineIcon,
  AttachMoney as AttachMoneyIcon,
  Refresh as RefreshIcon,
} from '@mui/icons-material';

interface Position {
  symbol: string;
  shares: number;
  avgPrice: number;
  currentPrice: number;
  marketValue: number;
  unrealizedPL: number;
  unrealizedPLPercent: number;
  sector: string;
  allocation: number;
}

interface PerformanceMetric {
  name: string;
  value: string;
  change: string;
  trend: 'up' | 'down' | 'neutral';
}

// Mock portfolio data
const mockPositions: Position[] = [
  {
    symbol: 'AAPL',
    shares: 100,
    avgPrice: 150.25,
    currentPrice: 175.30,
    marketValue: 17530,
    unrealizedPL: 2505,
    unrealizedPLPercent: 16.67,
    sector: 'Technology',
    allocation: 35.2,
  },
  {
    symbol: 'GOOGL',
    shares: 50,
    avgPrice: 2800.00,
    currentPrice: 2950.75,
    marketValue: 147537.50,
    unrealizedPL: 7537.50,
    unrealizedPLPercent: 5.38,
    sector: 'Technology',
    allocation: 29.6,
  },
  {
    symbol: 'MSFT',
    shares: 75,
    avgPrice: 330.50,
    currentPrice: 345.20,
    marketValue: 25890,
    unrealizedPL: 1102.50,
    unrealizedPLPercent: 4.45,
    sector: 'Technology',
    allocation: 5.2,
  },
  {
    symbol: 'TSLA',
    shares: 25,
    avgPrice: 850.00,
    currentPrice: 795.25,
    marketValue: 19881.25,
    unrealizedPL: -1368.75,
    unrealizedPLPercent: -6.44,
    sector: 'Consumer Cyclical',
    allocation: 4.0,
  },
  {
    symbol: 'JPM',
    shares: 80,
    avgPrice: 140.75,
    currentPrice: 152.80,
    marketValue: 12224,
    unrealizedPL: 964,
    unrealizedPLPercent: 8.56,
    sector: 'Financial',
    allocation: 2.4,
  },
];

const mockPerformanceMetrics: PerformanceMetric[] = [
  { name: 'Total Return', value: '$12,740.25', change: '+5.89%', trend: 'up' },
  { name: 'Day Change', value: '$1,247.80', change: '+0.52%', trend: 'up' },
  { name: 'Total Value', value: '$223,062.75', change: '---', trend: 'neutral' },
  { name: 'Cash Balance', value: '$15,420.50', change: '---', trend: 'neutral' },
];

interface TabPanelProps {
  children?: React.ReactNode;
  index: number;
  value: number;
}

function TabPanel(props: TabPanelProps) {
  const { children, value, index, ...other } = props;
  return (
    <div
      role="tabpanel"
      hidden={value !== index}
      id={`portfolio-tabpanel-${index}`}
      aria-labelledby={`portfolio-tab-${index}`}
      {...other}
    >
      {value === index && <Box sx={{ py: 3 }}>{children}</Box>}
    </div>
  );
}

const Portfolio: React.FC = () => {
  const [activeTab, setActiveTab] = useState(0);
  const [lastUpdated, setLastUpdated] = useState(new Date());

  const handleTabChange = (event: React.SyntheticEvent, newValue: number) => {
    setActiveTab(newValue);
  };

  const handleRefresh = () => {
    setLastUpdated(new Date());
  };

  // Calculate portfolio totals
  const portfolioSummary = useMemo(() => {
    const totalMarketValue = mockPositions.reduce((sum, pos) => sum + pos.marketValue, 0);
    const totalUnrealizedPL = mockPositions.reduce((sum, pos) => sum + pos.unrealizedPL, 0);
    const totalCost = mockPositions.reduce((sum, pos) => sum + (pos.avgPrice * pos.shares), 0);
    const cashBalance = 15420.50;
    const totalValue = totalMarketValue + cashBalance;
    
    return {
      totalValue,
      totalMarketValue,
      totalUnrealizedPL,
      totalUnrealizedPLPercent: (totalUnrealizedPL / totalCost) * 100,
      cashBalance,
      totalCost,
    };
  }, []);

  // Calculate sector allocation
  const sectorAllocation = useMemo(() => {
    const sectors: Record<string, number> = {};
    mockPositions.forEach(pos => {
      sectors[pos.sector] = (sectors[pos.sector] || 0) + pos.marketValue;
    });
    
    return Object.entries(sectors).map(([sector, value]) => ({
      sector,
      value,
      percentage: (value / portfolioSummary.totalMarketValue) * 100,
    }));
  }, [portfolioSummary.totalMarketValue]);

  return (
    <Box sx={{ p: 3 }}>
      {/* Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Box>
          <Typography variant="h4" gutterBottom>
            Portfolio Overview
          </Typography>
          <Typography variant="body2" color="textSecondary">
            Last updated: {lastUpdated.toLocaleString()}
          </Typography>
        </Box>
        <Tooltip title="Refresh Data">
          <IconButton onClick={handleRefresh} color="primary">
            <RefreshIcon />
          </IconButton>
        </Tooltip>
      </Box>

      {/* Portfolio Status Alert */}
      <Alert severity="info" sx={{ mb: 3 }}>
        <strong>Paper Trading Mode:</strong> This portfolio shows simulated positions.
        Real trading will be available in Week 15-16 implementation phase.
      </Alert>

      {/* Portfolio Summary Cards */}
      <Grid container spacing={3} sx={{ mb: 3 }}>
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Box>
                  <Typography color="textSecondary" gutterBottom>
                    Total Portfolio Value
                  </Typography>
                  <Typography variant="h5">
                    ${portfolioSummary.totalValue.toLocaleString()}
                  </Typography>
                </Box>
                <AccountBalanceIcon color="primary" sx={{ fontSize: 40 }} />
              </Box>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Box>
                  <Typography color="textSecondary" gutterBottom>
                    Unrealized P&L
                  </Typography>
                  <Typography
                    variant="h5"
                    color={portfolioSummary.totalUnrealizedPL >= 0 ? 'success.main' : 'error.main'}
                  >
                    ${portfolioSummary.totalUnrealizedPL.toLocaleString()}
                  </Typography>
                  <Typography
                    variant="body2"
                    color={portfolioSummary.totalUnrealizedPL >= 0 ? 'success.main' : 'error.main'}
                  >
                    {portfolioSummary.totalUnrealizedPLPercent.toFixed(2)}%
                  </Typography>
                </Box>
                {portfolioSummary.totalUnrealizedPL >= 0 ?
                  <TrendingUpIcon color="success" sx={{ fontSize: 40 }} /> :
                  <TrendingDownIcon color="error" sx={{ fontSize: 40 }} />
                }
              </Box>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Box>
                  <Typography color="textSecondary" gutterBottom>
                    Cash Balance
                  </Typography>
                  <Typography variant="h5">
                    ${portfolioSummary.cashBalance.toLocaleString()}
                  </Typography>
                </Box>
                <AttachMoneyIcon color="success" sx={{ fontSize: 40 }} />
              </Box>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Box>
                  <Typography color="textSecondary" gutterBottom>
                    Active Positions
                  </Typography>
                  <Typography variant="h5">
                    {mockPositions.length}
                  </Typography>
                </Box>
                <AssessmentIcon color="info" sx={{ fontSize: 40 }} />
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Tabs */}
      <Box sx={{ borderBottom: 1, borderColor: 'divider', mb: 3 }}>
        <Tabs value={activeTab} onChange={handleTabChange}>
          <Tab label="Positions" />
          <Tab label="Sector Allocation" />
          <Tab label="Performance" />
        </Tabs>
      </Box>

      {/* Positions Tab */}
      <TabPanel value={activeTab} index={0}>
        <TableContainer component={Paper}>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Symbol</TableCell>
                <TableCell align="right">Shares</TableCell>
                <TableCell align="right">Avg Price</TableCell>
                <TableCell align="right">Current Price</TableCell>
                <TableCell align="right">Market Value</TableCell>
                <TableCell align="right">Unrealized P&L</TableCell>
                <TableCell align="right">% Change</TableCell>
                <TableCell>Sector</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {mockPositions.map((position) => (
                <TableRow key={position.symbol} hover>
                  <TableCell>
                    <Typography variant="subtitle2" fontWeight="bold">
                      {position.symbol}
                    </Typography>
                  </TableCell>
                  <TableCell align="right">{position.shares.toLocaleString()}</TableCell>
                  <TableCell align="right">${position.avgPrice.toFixed(2)}</TableCell>
                  <TableCell align="right">${position.currentPrice.toFixed(2)}</TableCell>
                  <TableCell align="right">${position.marketValue.toLocaleString()}</TableCell>
                  <TableCell
                    align="right"
                    sx={{ color: position.unrealizedPL >= 0 ? 'success.main' : 'error.main' }}
                  >
                    ${position.unrealizedPL.toLocaleString()}
                  </TableCell>
                  <TableCell
                    align="right"
                    sx={{ color: position.unrealizedPLPercent >= 0 ? 'success.main' : 'error.main' }}
                  >
                    {position.unrealizedPLPercent >= 0 ? '+' : ''}{position.unrealizedPLPercent.toFixed(2)}%
                  </TableCell>
                  <TableCell>
                    <Chip label={position.sector} size="small" variant="outlined" />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </TabPanel>

      {/* Sector Allocation Tab */}
      <TabPanel value={activeTab} index={1}>
        <Grid container spacing={3}>
          {sectorAllocation.map((sector) => (
            <Grid item xs={12} md={6} key={sector.sector}>
              <Card>
                <CardContent>
                  <Typography variant="h6" gutterBottom>
                    {sector.sector}
                  </Typography>
                  <Typography variant="h4" color="primary" gutterBottom>
                    {sector.percentage.toFixed(1)}%
                  </Typography>
                  <Typography variant="body2" color="textSecondary" gutterBottom>
                    ${sector.value.toLocaleString()}
                  </Typography>
                  <LinearProgress
                    variant="determinate"
                    value={sector.percentage}
                    sx={{ height: 8, borderRadius: 4 }}
                  />
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      </TabPanel>

      {/* Performance Tab */}
      <TabPanel value={activeTab} index={2}>
        <Grid container spacing={3}>
          {mockPerformanceMetrics.map((metric) => (
            <Grid item xs={12} sm={6} md={3} key={metric.name}>
              <Card>
                <CardContent>
                  <Typography color="textSecondary" gutterBottom>
                    {metric.name}
                  </Typography>
                  <Typography variant="h5" gutterBottom>
                    {metric.value}
                  </Typography>
                  {metric.change !== '---' && (
                    <Box sx={{ display: 'flex', alignItems: 'center' }}>
                      {metric.trend === 'up' ? (
                        <TrendingUpIcon color="success" fontSize="small" />
                      ) : metric.trend === 'down' ? (
                        <TrendingDownIcon color="error" fontSize="small" />
                      ) : (
                        <TimelineIcon color="info" fontSize="small" />
                      )}
                      <Typography
                        variant="body2"
                        color={
                          metric.trend === 'up' ? 'success.main' :
                          metric.trend === 'down' ? 'error.main' : 'textSecondary'
                        }
                        sx={{ ml: 0.5 }}
                      >
                        {metric.change}
                      </Typography>
                    </Box>
                  )}
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      </TabPanel>
    </Box>
  );
};

export default Portfolio;
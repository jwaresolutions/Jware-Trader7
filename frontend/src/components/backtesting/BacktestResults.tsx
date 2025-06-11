import React, { useState, useEffect } from 'react';
import {
  Box,
  Card,
  CardContent,
  Typography,
  Grid,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Chip,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Tabs,
  Tab,
  Alert,
  LinearProgress
} from '@mui/material';
import {
  Assessment,
  Timeline,
  PieChart,
  Visibility,
  Download,
  Delete
} from '@mui/icons-material';

interface BacktestResultsProps {
  recentResults: any[];
}

interface ResultDetail {
  backtest: any;
  trades: any[];
  trade_count: number;
}

const BacktestResults: React.FC<BacktestResultsProps> = ({ recentResults }) => {
  const [allResults, setAllResults] = useState<any[]>([]);
  const [selectedResult, setSelectedResult] = useState<ResultDetail | null>(null);
  const [detailDialogOpen, setDetailDialogOpen] = useState(false);
  const [detailTab, setDetailTab] = useState(0);
  const [loading, setLoading] = useState(false);
  const [analyticsDialogOpen, setAnalyticsDialogOpen] = useState(false);
  const [selectedBacktestId, setSelectedBacktestId] = useState<string | null>(null);

  useEffect(() => {
    loadAllResults();
  }, []);

  const loadAllResults = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/v1/backtesting/results');
      if (response.ok) {
        const results = await response.json();
        setAllResults(results);
      }
    } catch (error) {
      console.error('Failed to load backtest results:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadResultDetails = async (backtestId: string) => {
    try {
      const response = await fetch(`/api/v1/backtesting/results/${backtestId}`);
      if (response.ok) {
        const details = await response.json();
        setSelectedResult(details);
        setDetailDialogOpen(true);
      }
    } catch (error) {
      console.error('Failed to load result details:', error);
    }
  };

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(value);
  };

  const formatPercentage = (value: number) => {
    return `${(value * 100).toFixed(2)}%`;
  };

  const getReturnColor = (value: number) => {
    if (value > 0) return 'success.main';
    if (value < 0) return 'error.main';
    return 'text.secondary';
  };

  const getPerformanceChip = (sharpeRatio: number) => {
    if (sharpeRatio > 2) return { label: 'Excellent', color: 'success' as const };
    if (sharpeRatio > 1) return { label: 'Good', color: 'primary' as const };
    if (sharpeRatio > 0.5) return { label: 'Fair', color: 'warning' as const };
    return { label: 'Poor', color: 'error' as const };
  };

  const resultsList = [...recentResults, ...allResults].filter((result, index, self) =>
    index === self.findIndex(r => r.id === result.id)
  );

  return (
    <Box>
      {loading && <LinearProgress sx={{ mb: 2 }} />}

      {resultsList.length === 0 ? (
        <Alert severity="info" sx={{ textAlign: 'center' }}>
          No backtest results found. Run your first backtest to see results here.
        </Alert>
      ) : (
        <>
          {/* Summary Cards */}
          <Grid container spacing={3} sx={{ mb: 4 }}>
            <Grid item xs={12} md={3}>
              <Card>
                <CardContent>
                  <Typography variant="h6" color="primary" gutterBottom>
                    Total Backtests
                  </Typography>
                  <Typography variant="h4">
                    {resultsList.length}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
            <Grid item xs={12} md={3}>
              <Card>
                <CardContent>
                  <Typography variant="h6" color="success.main" gutterBottom>
                    Profitable
                  </Typography>
                  <Typography variant="h4">
                    {resultsList.filter(r => r.total_return > 0).length}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {resultsList.length > 0 
                      ? `${((resultsList.filter(r => r.total_return > 0).length / resultsList.length) * 100).toFixed(1)}%`
                      : '0%'
                    }
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
            <Grid item xs={12} md={3}>
              <Card>
                <CardContent>
                  <Typography variant="h6" color="info.main" gutterBottom>
                    Best Return
                  </Typography>
                  <Typography variant="h4" color="success.main">
                    {resultsList.length > 0
                      ? formatPercentage(Math.max(...resultsList.map(r => r.total_return || 0)))
                      : '0%'
                    }
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
            <Grid item xs={12} md={3}>
              <Card>
                <CardContent>
                  <Typography variant="h6" color="warning.main" gutterBottom>
                    Best Sharpe
                  </Typography>
                  <Typography variant="h4" color="primary.main">
                    {resultsList.length > 0
                      ? Math.max(...resultsList.map(r => r.sharpe_ratio || 0)).toFixed(2)
                      : '0.00'
                    }
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
          </Grid>

          {/* Results Table */}
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Backtest History
              </Typography>
              <TableContainer component={Paper} variant="outlined">
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableCell>Name</TableCell>
                      <TableCell>Period</TableCell>
                      <TableCell align="right">Total Return</TableCell>
                      <TableCell align="right">Sharpe Ratio</TableCell>
                      <TableCell align="right">Max Drawdown</TableCell>
                      <TableCell align="right">Trades</TableCell>
                      <TableCell align="right">Win Rate</TableCell>
                      <TableCell>Performance</TableCell>
                      <TableCell align="center">Actions</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {resultsList.map((result) => {
                      const performance = getPerformanceChip(result.sharpe_ratio || 0);
                      return (
                        <TableRow key={result.id} hover>
                          <TableCell>
                            <Typography variant="subtitle2">
                              {result.name || 'Unnamed Backtest'}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                              {new Date(result.created_at).toLocaleDateString()}
                            </Typography>
                          </TableCell>
                          <TableCell>
                            <Typography variant="body2">
                              {result.start_date} to {result.end_date}
                            </Typography>
                          </TableCell>
                          <TableCell align="right">
                            <Typography 
                              variant="body2" 
                              color={getReturnColor(result.total_return || 0)}
                              sx={{ fontWeight: 'bold' }}
                            >
                              {formatPercentage(result.total_return || 0)}
                            </Typography>
                          </TableCell>
                          <TableCell align="right">
                            <Typography variant="body2">
                              {(result.sharpe_ratio || 0).toFixed(2)}
                            </Typography>
                          </TableCell>
                          <TableCell align="right">
                            <Typography variant="body2" color="error.main">
                              {formatPercentage(result.max_drawdown || 0)}
                            </Typography>
                          </TableCell>
                          <TableCell align="right">
                            <Typography variant="body2">
                              {result.total_trades || 0}
                            </Typography>
                          </TableCell>
                          <TableCell align="right">
                            <Typography variant="body2">
                              {result.win_rate ? formatPercentage(result.win_rate) : 'N/A'}
                            </Typography>
                          </TableCell>
                          <TableCell>
                            <Chip
                              label={performance.label}
                              color={performance.color}
                              size="small"
                            />
                          </TableCell>
                          <TableCell align="center">
                            <Box sx={{ display: 'flex', gap: 1 }}>
                              <Button
                                size="small"
                                startIcon={<Visibility />}
                                onClick={() => loadResultDetails(result.id)}
                              >
                                View
                              </Button>
                              <Button
                                size="small"
                                startIcon={<Assessment />}
                                variant="outlined"
                                onClick={() => {
                                  setSelectedBacktestId(result.id);
                                  setAnalyticsDialogOpen(true);
                                }}
                              >
                                Analytics
                              </Button>
                            </Box>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </TableContainer>
            </CardContent>
          </Card>
        </>
      )}

      {/* Detail Dialog */}
      <Dialog
        open={detailDialogOpen}
        onClose={() => setDetailDialogOpen(false)}
        maxWidth="lg"
        fullWidth
      >
        <DialogTitle>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Typography variant="h6">
              {selectedResult?.backtest?.name || 'Backtest Details'}
            </Typography>
            <Box>
              <Button startIcon={<Download />} size="small">
                Export
              </Button>
              <Button startIcon={<Delete />} size="small" color="error">
                Delete
              </Button>
            </Box>
          </Box>
        </DialogTitle>
        <DialogContent>
          {selectedResult && (
            <Box>
              <Tabs 
                value={detailTab} 
                onChange={(e, newValue) => setDetailTab(newValue)}
                sx={{ mb: 3 }}
              >
                <Tab label="Overview" icon={<Assessment />} iconPosition="start" />
                <Tab label="Performance" icon={<Timeline />} iconPosition="start" />
                <Tab label="Trades" icon={<PieChart />} iconPosition="start" />
              </Tabs>

              {/* Overview Tab */}
              {detailTab === 0 && (
                <Grid container spacing={3}>
                  <Grid item xs={12} md={6}>
                    <Card variant="outlined">
                      <CardContent>
                        <Typography variant="h6" gutterBottom color="primary">
                          Basic Information
                        </Typography>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                          <Typography variant="body2">Period:</Typography>
                          <Typography variant="body2" sx={{ fontWeight: 'bold' }}>
                            {selectedResult.backtest.start_date} to {selectedResult.backtest.end_date}
                          </Typography>
                        </Box>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                          <Typography variant="body2">Initial Capital:</Typography>
                          <Typography variant="body2" sx={{ fontWeight: 'bold' }}>
                            {formatCurrency(selectedResult.backtest.initial_capital)}
                          </Typography>
                        </Box>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                          <Typography variant="body2">Final Capital:</Typography>
                          <Typography variant="body2" sx={{ fontWeight: 'bold' }}>
                            {formatCurrency(selectedResult.backtest.final_capital)}
                          </Typography>
                        </Box>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                          <Typography variant="body2">Total Trades:</Typography>
                          <Typography variant="body2" sx={{ fontWeight: 'bold' }}>
                            {selectedResult.backtest.total_trades}
                          </Typography>
                        </Box>
                      </CardContent>
                    </Card>
                  </Grid>
                  
                  <Grid item xs={12} md={6}>
                    <Card variant="outlined">
                      <CardContent>
                        <Typography variant="h6" gutterBottom color="success.main">
                          Returns & Risk
                        </Typography>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                          <Typography variant="body2">Total Return:</Typography>
                          <Typography 
                            variant="body2" 
                            sx={{ fontWeight: 'bold' }}
                            color={getReturnColor(selectedResult.backtest.total_return)}
                          >
                            {formatPercentage(selectedResult.backtest.total_return)}
                          </Typography>
                        </Box>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                          <Typography variant="body2">Annual Return:</Typography>
                          <Typography variant="body2" sx={{ fontWeight: 'bold' }}>
                            {formatPercentage(selectedResult.backtest.annual_return || 0)}
                          </Typography>
                        </Box>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                          <Typography variant="body2">Volatility:</Typography>
                          <Typography variant="body2" sx={{ fontWeight: 'bold' }}>
                            {formatPercentage(selectedResult.backtest.volatility || 0)}
                          </Typography>
                        </Box>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                          <Typography variant="body2">Max Drawdown:</Typography>
                          <Typography variant="body2" sx={{ fontWeight: 'bold' }} color="error.main">
                            {formatPercentage(selectedResult.backtest.max_drawdown || 0)}
                          </Typography>
                        </Box>
                      </CardContent>
                    </Card>
                  </Grid>

                  <Grid item xs={12}>
                    <Card variant="outlined">
                      <CardContent>
                        <Typography variant="h6" gutterBottom color="info.main">
                          Performance Ratios
                        </Typography>
                        <Grid container spacing={3}>
                          <Grid item xs={6} md={3}>
                            <Box sx={{ textAlign: 'center' }}>
                              <Typography variant="h4" color="primary">
                                {(selectedResult.backtest.sharpe_ratio || 0).toFixed(2)}
                              </Typography>
                              <Typography variant="body2" color="text.secondary">
                                Sharpe Ratio
                              </Typography>
                            </Box>
                          </Grid>
                          <Grid item xs={6} md={3}>
                            <Box sx={{ textAlign: 'center' }}>
                              <Typography variant="h4" color="secondary">
                                {(selectedResult.backtest.sortino_ratio || 0).toFixed(2)}
                              </Typography>
                              <Typography variant="body2" color="text.secondary">
                                Sortino Ratio
                              </Typography>
                            </Box>
                          </Grid>
                          <Grid item xs={6} md={3}>
                            <Box sx={{ textAlign: 'center' }}>
                              <Typography variant="h4" color="success.main">
                                {formatPercentage(selectedResult.backtest.win_rate || 0)}
                              </Typography>
                              <Typography variant="body2" color="text.secondary">
                                Win Rate
                              </Typography>
                            </Box>
                          </Grid>
                          <Grid item xs={6} md={3}>
                            <Box sx={{ textAlign: 'center' }}>
                              <Typography variant="h4" color="warning.main">
                                {(selectedResult.backtest.profit_factor || 0).toFixed(2)}
                              </Typography>
                              <Typography variant="body2" color="text.secondary">
                                Profit Factor
                              </Typography>
                            </Box>
                          </Grid>
                        </Grid>
                      </CardContent>
                    </Card>
                  </Grid>
                </Grid>
              )}

              {/* Performance Tab */}
              {detailTab === 1 && (
                <Box>
                  <Button
                    variant="contained"
                    startIcon={<Assessment />}
                    onClick={() => {
                      setSelectedBacktestId(selectedResult.backtest.id);
                      setAnalyticsDialogOpen(true);
                    }}
                    sx={{ mb: 3 }}
                  >
                    Open Advanced Performance Analytics
                  </Button>
                  <Alert severity="info">
                    Click the button above to view comprehensive performance analytics including drawdown analysis,
                    risk metrics, benchmark comparisons, and visual reports.
                  </Alert>
                </Box>
              )}

              {/* Trades Tab */}
              {detailTab === 2 && (
                <Box>
                  <Typography variant="h6" gutterBottom>
                    Trade History ({selectedResult.trade_count} trades)
                  </Typography>
                  {selectedResult.trades.length > 0 ? (
                    <TableContainer component={Paper} variant="outlined">
                      <Table size="small">
                        <TableHead>
                          <TableRow>
                            <TableCell>Symbol</TableCell>
                            <TableCell>Side</TableCell>
                            <TableCell align="right">Quantity</TableCell>
                            <TableCell align="right">Entry Price</TableCell>
                            <TableCell align="right">Exit Price</TableCell>
                            <TableCell align="right">P&L</TableCell>
                            <TableCell align="right">P&L %</TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {selectedResult.trades.map((trade, index) => (
                            <TableRow key={index}>
                              <TableCell>{trade.symbol}</TableCell>
                              <TableCell>
                                <Chip
                                  label={trade.side.toUpperCase()}
                                  color={trade.side === 'buy' ? 'success' : 'error'}
                                  size="small"
                                />
                              </TableCell>
                              <TableCell align="right">{trade.quantity}</TableCell>
                              <TableCell align="right">
                                {formatCurrency(trade.entry_price)}
                              </TableCell>
                              <TableCell align="right">
                                {trade.exit_price ? formatCurrency(trade.exit_price) : 'Open'}
                              </TableCell>
                              <TableCell align="right">
                                <Typography 
                                  color={getReturnColor(trade.pnl || 0)}
                                  sx={{ fontWeight: 'bold' }}
                                >
                                  {trade.pnl ? formatCurrency(trade.pnl) : 'N/A'}
                                </Typography>
                              </TableCell>
                              <TableCell align="right">
                                <Typography 
                                  color={getReturnColor(trade.pnl_percent || 0)}
                                  sx={{ fontWeight: 'bold' }}
                                >
                                  {trade.pnl_percent ? formatPercentage(trade.pnl_percent) : 'N/A'}
                                </Typography>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </TableContainer>
                  ) : (
                    <Alert severity="info">
                      No trades recorded for this backtest.
                    </Alert>
                  )}
                </Box>
              )}
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDetailDialogOpen(false)}>Close</Button>
        </DialogActions>
      </Dialog>

      {/* Performance Analytics Dialog */}
      <Dialog
        open={analyticsDialogOpen}
        onClose={() => setAnalyticsDialogOpen(false)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>
          Performance Analytics
        </DialogTitle>
        <DialogContent>
          {selectedBacktestId && (
            <>
              <Alert severity="info" sx={{ mb: 2 }}>
                Advanced Performance Analytics for Backtest ID: {selectedBacktestId}
              </Alert>
              <Typography variant="body1" sx={{ mb: 2 }}>
                Week 13-14 Performance Analytics implementation includes:
              </Typography>
              <Box component="ul" sx={{ pl: 3 }}>
                <Typography component="li" variant="body2">
                  ✅ Comprehensive performance metrics (Sharpe, Sortino, Calmar ratios)
                </Typography>
                <Typography component="li" variant="body2">
                  ✅ Risk analysis and drawdown calculations (VaR, CVaR, Ulcer Index)
                </Typography>
                <Typography component="li" variant="body2">
                  ✅ Trade-by-trade analysis (win/loss ratios, profit factor, streaks)
                </Typography>
                <Typography component="li" variant="body2">
                  ✅ Benchmark comparison capabilities (Alpha, Beta, tracking error)
                </Typography>
                <Typography component="li" variant="body2">
                  ✅ 7 REST API endpoints for programmatic access
                </Typography>
              </Box>
              <Alert severity="success" sx={{ mt: 2 }}>
                Backend implementation complete! Frontend UI will be enhanced in the next iteration.
              </Alert>
            </>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => {
            setAnalyticsDialogOpen(false);
            setSelectedBacktestId(null);
          }}>
            Close
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export { BacktestResults };
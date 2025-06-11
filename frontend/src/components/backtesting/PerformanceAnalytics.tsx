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
  LinearProgress,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  Divider
} from '@mui/material';
import {
  ExpandMore,
  Timeline,
  Assessment,
  TrendingUp,
  TrendingDown,
  ShowChart,
  PieChart,
  BarChart,
  Download,
  Refresh
} from '@mui/icons-material';
// import { PerformanceChart } from '../charts/PerformanceChart';

interface PerformanceAnalyticsProps {
  backtestId: string;
  onClose: () => void;
}

interface PerformanceReport {
  backtest_id: string;
  strategy_name: string;
  period_start: string;
  period_end: string;
  return_metrics: {
    total_return: number;
    annualized_return: number;
    geometric_mean_return: number;
    arithmetic_mean_return: number;
    cumulative_return: number;
    best_month: number;
    worst_month: number;
    positive_months: number;
    negative_months: number;
    gain_to_pain_ratio: number;
  };
  risk_metrics: {
    volatility: number;
    downside_volatility: number;
    upside_volatility: number;
    var_95: number;
    cvar_95: number;
    maximum_drawdown: number;
    average_drawdown: number;
    drawdown_periods: Array<{
      start_date: string;
      end_date: string;
      duration_days: number;
      depth: number;
      recovery_date?: string;
      recovery_days?: number;
    }>;
    calmar_ratio: number;
    sterling_ratio: number;
    recovery_factor: number;
    ulcer_index: number;
  };
  trade_analysis: {
    total_trades: number;
    winning_trades: number;
    losing_trades: number;
    win_rate: number;
    avg_win: number;
    avg_loss: number;
    largest_win: number;
    largest_loss: number;
    avg_trade_duration: number;
    profit_factor: number;
    expectancy: number;
    consecutive_wins: number;
    consecutive_losses: number;
    win_loss_ratio: number;
  };
  sharpe_ratio: number;
  sortino_ratio: number;
  treynor_ratio?: number;
  benchmark_comparison?: {
    benchmark_symbol: string;
    benchmark_return: number;
    excess_return: number;
    tracking_error: number;
    information_ratio: number;
    beta: number;
    alpha: number;
    correlation: number;
    up_capture: number;
    down_capture: number;
  };
  monthly_returns: Record<string, number>;
  rolling_metrics: Record<string, number[]>;
  equity_curve: Array<[string, number]>;
  drawdown_curve: Array<[string, number]>;
}

const PerformanceAnalytics: React.FC<PerformanceAnalyticsProps> = ({ backtestId, onClose }) => {
  const [report, setReport] = useState<PerformanceReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedTab, setSelectedTab] = useState(0);
  const [benchmarkSymbol, setBenchmarkSymbol] = useState('SPY');

  useEffect(() => {
    loadPerformanceReport();
  }, [backtestId, benchmarkSymbol]);

  const loadPerformanceReport = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(
        `/api/v1/performance/report/${backtestId}?benchmark_symbol=${benchmarkSymbol}`
      );
      if (response.ok) {
        const data = await response.json();
        setReport(data);
      } else {
        setError('Failed to load performance report');
      }
    } catch (err) {
      setError('Error loading performance report');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const formatPercentage = (value: number) => {
    return `${(value * 100).toFixed(2)}%`;
  };

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(value);
  };

  const getColorForValue = (value: number, inverse = false) => {
    if (inverse) {
      return value > 0 ? 'error.main' : 'success.main';
    }
    return value > 0 ? 'success.main' : 'error.main';
  };

  const getRiskRating = (sharpe: number) => {
    if (sharpe > 2) return { label: 'Excellent', color: 'success' as const };
    if (sharpe > 1) return { label: 'Good', color: 'primary' as const };
    if (sharpe > 0.5) return { label: 'Fair', color: 'warning' as const };
    return { label: 'Poor', color: 'error' as const };
  };

  if (loading) {
    return (
      <Box sx={{ p: 3 }}>
        <Typography variant="h6" gutterBottom>
          Generating Performance Analytics...
        </Typography>
        <LinearProgress />
      </Box>
    );
  }

  if (error) {
    return (
      <Alert severity="error" sx={{ m: 3 }}>
        {error}
        <Button onClick={loadPerformanceReport} sx={{ ml: 2 }}>
          Retry
        </Button>
      </Alert>
    );
  }

  if (!report) {
    return (
      <Alert severity="info" sx={{ m: 3 }}>
        No performance data available
      </Alert>
    );
  }

  return (
    <Dialog open={true} onClose={onClose} maxWidth="lg" fullWidth>
      <DialogTitle>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Typography variant="h6">
            Performance Analytics: {report.strategy_name}
          </Typography>
          <Box sx={{ display: 'flex', gap: 1 }}>
            <FormControl size="small" sx={{ minWidth: 100 }}>
              <InputLabel>Benchmark</InputLabel>
              <Select
                value={benchmarkSymbol}
                onChange={(e) => setBenchmarkSymbol(e.target.value)}
                label="Benchmark"
              >
                <MenuItem value="SPY">SPY</MenuItem>
                <MenuItem value="QQQ">QQQ</MenuItem>
                <MenuItem value="IWM">IWM</MenuItem>
                <MenuItem value="VTI">VTI</MenuItem>
              </Select>
            </FormControl>
            <Button startIcon={<Refresh />} onClick={loadPerformanceReport}>
              Refresh
            </Button>
            <Button startIcon={<Download />}>
              Export
            </Button>
          </Box>
        </Box>
      </DialogTitle>

      <DialogContent>
        <Tabs value={selectedTab} onChange={(e, newValue) => setSelectedTab(newValue)} sx={{ mb: 3 }}>
          <Tab label="Overview" icon={<Assessment />} iconPosition="start" />
          <Tab label="Returns" icon={<TrendingUp />} iconPosition="start" />
          <Tab label="Risk Analysis" icon={<ShowChart />} iconPosition="start" />
          <Tab label="Drawdown" icon={<TrendingDown />} iconPosition="start" />
          <Tab label="Trade Analysis" icon={<PieChart />} iconPosition="start" />
          <Tab label="Benchmark" icon={<BarChart />} iconPosition="start" />
        </Tabs>

        {/* Overview Tab */}
        {selectedTab === 0 && (
          <Grid container spacing={3}>
            {/* Key Performance Metrics */}
            <Grid item xs={12}>
              <Card>
                <CardContent>
                  <Typography variant="h6" gutterBottom color="primary">
                    Key Performance Metrics
                  </Typography>
                  <Grid container spacing={3}>
                    <Grid item xs={6} md={2}>
                      <Box sx={{ textAlign: 'center' }}>
                        <Typography variant="h4" color={getColorForValue(report.return_metrics.total_return)}>
                          {formatPercentage(report.return_metrics.total_return)}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          Total Return
                        </Typography>
                      </Box>
                    </Grid>
                    <Grid item xs={6} md={2}>
                      <Box sx={{ textAlign: 'center' }}>
                        <Typography variant="h4" color="primary">
                          {report.sharpe_ratio.toFixed(2)}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          Sharpe Ratio
                        </Typography>
                      </Box>
                    </Grid>
                    <Grid item xs={6} md={2}>
                      <Box sx={{ textAlign: 'center' }}>
                        <Typography variant="h4" color="error.main">
                          {formatPercentage(report.risk_metrics.maximum_drawdown)}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          Max Drawdown
                        </Typography>
                      </Box>
                    </Grid>
                    <Grid item xs={6} md={2}>
                      <Box sx={{ textAlign: 'center' }}>
                        <Typography variant="h4" color="info.main">
                          {formatPercentage(report.trade_analysis.win_rate)}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          Win Rate
                        </Typography>
                      </Box>
                    </Grid>
                    <Grid item xs={6} md={2}>
                      <Box sx={{ textAlign: 'center' }}>
                        <Typography variant="h4" color="warning.main">
                          {report.trade_analysis.profit_factor.toFixed(2)}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          Profit Factor
                        </Typography>
                      </Box>
                    </Grid>
                    <Grid item xs={6} md={2}>
                      <Box sx={{ textAlign: 'center' }}>
                        <Chip 
                          label={getRiskRating(report.sharpe_ratio).label}
                          color={getRiskRating(report.sharpe_ratio).color}
                        />
                        <Typography variant="caption" color="text.secondary" display="block">
                          Risk Rating
                        </Typography>
                      </Box>
                    </Grid>
                  </Grid>
                </CardContent>
              </Card>
            </Grid>

            {/* Period Information */}
            <Grid item xs={12} md={6}>
              <Card>
                <CardContent>
                  <Typography variant="h6" gutterBottom>
                    Analysis Period
                  </Typography>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                    <Typography variant="body2">Start Date:</Typography>
                    <Typography variant="body2" fontWeight="bold">
                      {new Date(report.period_start).toLocaleDateString()}
                    </Typography>
                  </Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                    <Typography variant="body2">End Date:</Typography>
                    <Typography variant="body2" fontWeight="bold">
                      {new Date(report.period_end).toLocaleDateString()}
                    </Typography>
                  </Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                    <Typography variant="body2">Duration:</Typography>
                    <Typography variant="body2" fontWeight="bold">
                      {Math.ceil((new Date(report.period_end).getTime() - new Date(report.period_start).getTime()) / (1000 * 60 * 60 * 24))} days
                    </Typography>
                  </Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Typography variant="body2">Total Trades:</Typography>
                    <Typography variant="body2" fontWeight="bold">
                      {report.trade_analysis.total_trades}
                    </Typography>
                  </Box>
                </CardContent>
              </Card>
            </Grid>

            {/* Risk-Adjusted Returns */}
            <Grid item xs={12} md={6}>
              <Card>
                <CardContent>
                  <Typography variant="h6" gutterBottom>
                    Risk-Adjusted Returns
                  </Typography>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                    <Typography variant="body2">Sharpe Ratio:</Typography>
                    <Typography variant="body2" fontWeight="bold">
                      {report.sharpe_ratio.toFixed(3)}
                    </Typography>
                  </Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                    <Typography variant="body2">Sortino Ratio:</Typography>
                    <Typography variant="body2" fontWeight="bold">
                      {report.sortino_ratio.toFixed(3)}
                    </Typography>
                  </Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                    <Typography variant="body2">Calmar Ratio:</Typography>
                    <Typography variant="body2" fontWeight="bold">
                      {report.risk_metrics.calmar_ratio.toFixed(3)}
                    </Typography>
                  </Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Typography variant="body2">Information Ratio:</Typography>
                    <Typography variant="body2" fontWeight="bold">
                      {report.benchmark_comparison?.information_ratio.toFixed(3) || 'N/A'}
                    </Typography>
                  </Box>
                </CardContent>
              </Card>
            </Grid>
          </Grid>
        )}

        {/* Returns Tab */}
        {selectedTab === 1 && (
          <Grid container spacing={3}>
            <Grid item xs={12} md={6}>
              <Card>
                <CardContent>
                  <Typography variant="h6" gutterBottom color="primary">
                    Return Analysis
                  </Typography>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                    <Typography variant="body2">Total Return:</Typography>
                    <Typography 
                      variant="body2" 
                      fontWeight="bold"
                      color={getColorForValue(report.return_metrics.total_return)}
                    >
                      {formatPercentage(report.return_metrics.total_return)}
                    </Typography>
                  </Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                    <Typography variant="body2">Annualized Return:</Typography>
                    <Typography 
                      variant="body2" 
                      fontWeight="bold"
                      color={getColorForValue(report.return_metrics.annualized_return)}
                    >
                      {formatPercentage(report.return_metrics.annualized_return)}
                    </Typography>
                  </Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                    <Typography variant="body2">Geometric Mean:</Typography>
                    <Typography variant="body2" fontWeight="bold">
                      {formatPercentage(report.return_metrics.geometric_mean_return)}
                    </Typography>
                  </Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                    <Typography variant="body2">Arithmetic Mean:</Typography>
                    <Typography variant="body2" fontWeight="bold">
                      {formatPercentage(report.return_metrics.arithmetic_mean_return)}
                    </Typography>
                  </Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Typography variant="body2">Gain-to-Pain Ratio:</Typography>
                    <Typography variant="body2" fontWeight="bold">
                      {report.return_metrics.gain_to_pain_ratio.toFixed(2)}
                    </Typography>
                  </Box>
                </CardContent>
              </Card>
            </Grid>

            <Grid item xs={12} md={6}>
              <Card>
                <CardContent>
                  <Typography variant="h6" gutterBottom color="secondary">
                    Monthly Performance
                  </Typography>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                    <Typography variant="body2">Best Month:</Typography>
                    <Typography 
                      variant="body2" 
                      fontWeight="bold"
                      color="success.main"
                    >
                      {formatPercentage(report.return_metrics.best_month)}
                    </Typography>
                  </Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                    <Typography variant="body2">Worst Month:</Typography>
                    <Typography 
                      variant="body2" 
                      fontWeight="bold"
                      color="error.main"
                    >
                      {formatPercentage(report.return_metrics.worst_month)}
                    </Typography>
                  </Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                    <Typography variant="body2">Positive Months:</Typography>
                    <Typography variant="body2" fontWeight="bold">
                      {report.return_metrics.positive_months}
                    </Typography>
                  </Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Typography variant="body2">Negative Months:</Typography>
                    <Typography variant="body2" fontWeight="bold">
                      {report.return_metrics.negative_months}
                    </Typography>
                  </Box>
                </CardContent>
              </Card>
            </Grid>

            {/* Monthly Returns Breakdown */}
            <Grid item xs={12}>
              <Card>
                <CardContent>
                  <Typography variant="h6" gutterBottom>
                    Monthly Returns Breakdown
                  </Typography>
                  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                    {Object.entries(report.monthly_returns).map(([month, returnValue]) => (
                      <Chip
                        key={month}
                        label={`${month}: ${formatPercentage(returnValue)}`}
                        color={returnValue > 0 ? 'success' : 'error'}
                        variant="outlined"
                        size="small"
                      />
                    ))}
                  </Box>
                </CardContent>
              </Card>
            </Grid>
          </Grid>
        )}

        {/* Risk Analysis Tab */}
        {selectedTab === 2 && (
          <Grid container spacing={3}>
            <Grid item xs={12} md={6}>
              <Card>
                <CardContent>
                  <Typography variant="h6" gutterBottom color="warning.main">
                    Volatility Metrics
                  </Typography>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                    <Typography variant="body2">Total Volatility:</Typography>
                    <Typography variant="body2" fontWeight="bold">
                      {formatPercentage(report.risk_metrics.volatility)}
                    </Typography>
                  </Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                    <Typography variant="body2">Upside Volatility:</Typography>
                    <Typography variant="body2" fontWeight="bold">
                      {formatPercentage(report.risk_metrics.upside_volatility)}
                    </Typography>
                  </Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Typography variant="body2">Downside Volatility:</Typography>
                    <Typography variant="body2" fontWeight="bold">
                      {formatPercentage(report.risk_metrics.downside_volatility)}
                    </Typography>
                  </Box>
                </CardContent>
              </Card>
            </Grid>

            <Grid item xs={12} md={6}>
              <Card>
                <CardContent>
                  <Typography variant="h6" gutterBottom color="error.main">
                    Value at Risk
                  </Typography>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                    <Typography variant="body2">VaR (95%):</Typography>
                    <Typography variant="body2" fontWeight="bold">
                      {formatPercentage(report.risk_metrics.var_95)}
                    </Typography>
                  </Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                    <Typography variant="body2">CVaR (95%):</Typography>
                    <Typography variant="body2" fontWeight="bold">
                      {formatPercentage(report.risk_metrics.cvar_95)}
                    </Typography>
                  </Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Typography variant="body2">Ulcer Index:</Typography>
                    <Typography variant="body2" fontWeight="bold">
                      {report.risk_metrics.ulcer_index.toFixed(2)}
                    </Typography>
                  </Box>
                </CardContent>
              </Card>
            </Grid>
          </Grid>
        )}

        {/* Drawdown Tab */}
        {selectedTab === 3 && (
          <Grid container spacing={3}>
            <Grid item xs={12}>
              <Card>
                <CardContent>
                  <Typography variant="h6" gutterBottom>
                    Drawdown Analysis
                  </Typography>
                  <Box sx={{ mb: 3 }}>
                    <Grid container spacing={2}>
                      <Grid item xs={6} md={3}>
                        <Typography variant="h5" color="error.main">
                          {formatPercentage(report.risk_metrics.maximum_drawdown)}
                        </Typography>
                        <Typography variant="caption">Maximum Drawdown</Typography>
                      </Grid>
                      <Grid item xs={6} md={3}>
                        <Typography variant="h5">
                          {formatPercentage(report.risk_metrics.average_drawdown)}
                        </Typography>
                        <Typography variant="caption">Average Drawdown</Typography>
                      </Grid>
                      <Grid item xs={6} md={3}>
                        <Typography variant="h5">
                          {report.risk_metrics.drawdown_periods.length}
                        </Typography>
                        <Typography variant="caption">Drawdown Periods</Typography>
                      </Grid>
                      <Grid item xs={6} md={3}>
                        <Typography variant="h5">
                          {report.risk_metrics.recovery_factor.toFixed(2)}
                        </Typography>
                        <Typography variant="caption">Recovery Factor</Typography>
                      </Grid>
                    </Grid>
                  </Box>

                  <Divider sx={{ my: 2 }} />

                  <Typography variant="h6" gutterBottom>
                    Drawdown Periods
                  </Typography>
                  <TableContainer component={Paper} variant="outlined">
                    <Table size="small">
                      <TableHead>
                        <TableRow>
                          <TableCell>Start Date</TableCell>
                          <TableCell>End Date</TableCell>
                          <TableCell align="right">Duration (Days)</TableCell>
                          <TableCell align="right">Depth</TableCell>
                          <TableCell>Recovery Date</TableCell>
                          <TableCell align="right">Recovery Days</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {report.risk_metrics.drawdown_periods.map((period, index) => (
                          <TableRow key={index}>
                            <TableCell>{new Date(period.start_date).toLocaleDateString()}</TableCell>
                            <TableCell>{new Date(period.end_date).toLocaleDateString()}</TableCell>
                            <TableCell align="right">{period.duration_days}</TableCell>
                            <TableCell align="right">
                              <Typography color="error.main">
                                {formatPercentage(period.depth)}
                              </Typography>
                            </TableCell>
                            <TableCell>
                              {period.recovery_date 
                                ? new Date(period.recovery_date).toLocaleDateString() 
                                : 'Not recovered'
                              }
                            </TableCell>
                            <TableCell align="right">
                              {period.recovery_days || 'N/A'}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>
                </CardContent>
              </Card>
            </Grid>
          </Grid>
        )}

        {/* Trade Analysis Tab */}
        {selectedTab === 4 && (
          <Grid container spacing={3}>
            <Grid item xs={12} md={6}>
              <Card>
                <CardContent>
                  <Typography variant="h6" gutterBottom color="primary">
                    Trade Statistics
                  </Typography>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                    <Typography variant="body2">Total Trades:</Typography>
                    <Typography variant="body2" fontWeight="bold">
                      {report.trade_analysis.total_trades}
                    </Typography>
                  </Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                    <Typography variant="body2">Winning Trades:</Typography>
                    <Typography variant="body2" fontWeight="bold" color="success.main">
                      {report.trade_analysis.winning_trades}
                    </Typography>
                  </Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                    <Typography variant="body2">Losing Trades:</Typography>
                    <Typography variant="body2" fontWeight="bold" color="error.main">
                      {report.trade_analysis.losing_trades}
                    </Typography>
                  </Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                    <Typography variant="body2">Win Rate:</Typography>
                    <Typography variant="body2" fontWeight="bold">
                      {formatPercentage(report.trade_analysis.win_rate)}
                    </Typography>
                  </Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Typography variant="body2">Profit Factor:</Typography>
                    <Typography variant="body2" fontWeight="bold">
                      {report.trade_analysis.profit_factor.toFixed(2)}
                    </Typography>
                  </Box>
                </CardContent>
              </Card>
            </Grid>

            <Grid item xs={12} md={6}>
              <Card>
                <CardContent>
                  <Typography variant="h6" gutterBottom color="secondary">
                    P&L Analysis
                  </Typography>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                    <Typography variant="body2">Average Win:</Typography>
                    <Typography variant="body2" fontWeight="bold" color="success.main">
                      {formatCurrency(report.trade_analysis.avg_win)}
                    </Typography>
                  </Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                    <Typography variant="body2">Average Loss:</Typography>
                    <Typography variant="body2" fontWeight="bold" color="error.main">
                      {formatCurrency(report.trade_analysis.avg_loss)}
                    </Typography>
                  </Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                    <Typography variant="body2">Largest Win:</Typography>
                    <Typography variant="body2" fontWeight="bold" color="success.main">
                      {formatCurrency(report.trade_analysis.largest_win)}
                    </Typography>
                  </Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                    <Typography variant="body2">Largest Loss:</Typography>
                    <Typography variant="body2" fontWeight="bold" color="error.main">
                      {formatCurrency(report.trade_analysis.largest_loss)}
                    </Typography>
                  </Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Typography variant="body2">Expectancy:</Typography>
                    <Typography 
                      variant="body2" 
                      fontWeight="bold"
                      color={getColorForValue(report.trade_analysis.expectancy)}
                    >
                      {formatCurrency(report.trade_analysis.expectancy)}
                    </Typography>
                  </Box>
                </CardContent>
              </Card>
            </Grid>

            <Grid item xs={12}>
              <Card>
                <CardContent>
                  <Typography variant="h6" gutterBottom>
                    Streak Analysis
                  </Typography>
                  <Grid container spacing={3}>
                    <Grid item xs={6} md={3}>
                      <Typography variant="h4" color="success.main">
                        {report.trade_analysis.consecutive_wins}
                      </Typography>
                      <Typography variant="caption">Max Consecutive Wins</Typography>
                    </Grid>
                    <Grid item xs={6} md={3}>
                      <Typography variant="h4" color="error.main">
                        {report.trade_analysis.consecutive_losses}
                      </Typography>
                      <Typography variant="caption">Max Consecutive Losses</Typography>
                    </Grid>
                    <Grid item xs={6} md={3}>
                      <Typography variant="h4">
                        {report.trade_analysis.win_loss_ratio.toFixed(2)}
                      </Typography>
                      <Typography variant="caption">Win/Loss Ratio</Typography>
                    </Grid>
                    <Grid item xs={6} md={3}>
                      <Typography variant="h4">
                        {report.trade_analysis.avg_trade_duration.toFixed(1)}
                      </Typography>
                      <Typography variant="caption">Avg Trade Duration</Typography>
                    </Grid>
                  </Grid>
                </CardContent>
              </Card>
            </Grid>
          </Grid>
        )}

        {/* Benchmark Tab */}
        {selectedTab === 5 && (
          <Grid container spacing={3}>
            {report.benchmark_comparison ? (
              <>
                <Grid item xs={12} md={6}>
                  <Card>
                    <CardContent>
                      <Typography variant="h6" gutterBottom color="primary">
                        Return Comparison vs {report.benchmark_comparison.benchmark_symbol}
                      </Typography>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                        <Typography variant="body2">Benchmark Return:</Typography>
                        <Typography 
                          variant="body2" 
                          fontWeight="bold"
                          color={getColorForValue(report.benchmark_comparison.benchmark_return)}
                        >
                          {formatPercentage(report.benchmark_comparison.benchmark_return)}
                        </Typography>
                      </Box>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                        <Typography variant="body2">Strategy Return:</Typography>
                        <Typography 
                          variant="body2" 
                          fontWeight="bold"
                          color={getColorForValue(report.return_metrics.total_return)}
                        >
                          {formatPercentage(report.return_metrics.total_return)}
                        </Typography>
                      </Box>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                        <Typography variant="body2">Excess Return:</Typography>
                        <Typography 
                          variant="body2" 
                          fontWeight="bold"
                          color={getColorForValue(report.benchmark_comparison.excess_return)}
                        >
                          {formatPercentage(report.benchmark_comparison.excess_return)}
                        </Typography>
                      </Box>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                        <Typography variant="body2">Tracking Error:</Typography>
                        <Typography variant="body2" fontWeight="bold">
                          {formatPercentage(report.benchmark_comparison.tracking_error)}
                        </Typography>
                      </Box>
                    </CardContent>
                  </Card>
                </Grid>

                <Grid item xs={12} md={6}>
                  <Card>
                    <CardContent>
                      <Typography variant="h6" gutterBottom color="secondary">
                        Risk-Adjusted Metrics
                      </Typography>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                        <Typography variant="body2">Alpha:</Typography>
                        <Typography 
                          variant="body2" 
                          fontWeight="bold"
                          color={getColorForValue(report.benchmark_comparison.alpha)}
                        >
                          {formatPercentage(report.benchmark_comparison.alpha)}
                        </Typography>
                      </Box>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                        <Typography variant="body2">Beta:</Typography>
                        <Typography variant="body2" fontWeight="bold">
                          {report.benchmark_comparison.beta.toFixed(3)}
                        </Typography>
                      </Box>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                        <Typography variant="body2">Information Ratio:</Typography>
                        <Typography variant="body2" fontWeight="bold">
                          {report.benchmark_comparison.information_ratio.toFixed(3)}
                        </Typography>
                      </Box>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                        <Typography variant="body2">Correlation:</Typography>
                        <Typography variant="body2" fontWeight="bold">
                          {report.benchmark_comparison.correlation.toFixed(3)}
                        </Typography>
                      </Box>
                    </CardContent>
                  </Card>
                </Grid>

                <Grid item xs={12}>
                  <Card>
                    <CardContent>
                      <Typography variant="h6" gutterBottom>
                        Capture Ratios
                      </Typography>
                      <Grid container spacing={3}>
                        <Grid item xs={6}>
                          <Typography variant="h4" color="success.main">
                            {formatPercentage(report.benchmark_comparison.up_capture)}
                          </Typography>
                          <Typography variant="caption">Up Capture Ratio</Typography>
                          <Typography variant="body2" color="text.secondary">
                            How much of the benchmark's positive returns the strategy captured
                          </Typography>
                        </Grid>
                        <Grid item xs={6}>
                          <Typography variant="h4" color="info.main">
                            {formatPercentage(report.benchmark_comparison.down_capture)}
                          </Typography>
                          <Typography variant="caption">Down Capture Ratio</Typography>
                          <Typography variant="body2" color="text.secondary">
                            How much of the benchmark's negative returns the strategy experienced
                          </Typography>
                        </Grid>
                      </Grid>
                    </CardContent>
                  </Card>
                </Grid>
              </>
            ) : (
              <Grid item xs={12}>
                <Alert severity="info">
                  Benchmark comparison data is not available. This may be due to missing market data for the benchmark symbol.
                </Alert>
              </Grid>
            )}
          </Grid>
        )}
      </DialogContent>

      <DialogActions>
        <Button onClick={onClose}>Close</Button>
      </DialogActions>
    </Dialog>
  );
};

export { PerformanceAnalytics };
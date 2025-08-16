import React, { useState, useEffect } from 'react';
import {
  Box,
  Card,
  CardContent,
  Typography,
  Grid,
  Button,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Chip,
  Alert,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  LinearProgress,
  OutlinedInput,
  SelectChangeEvent
} from '@mui/material';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';
import {
  Compare,
  Star
} from '@mui/icons-material';

interface StrategyComparisonProps {
  onComparisonStart: () => void;
  onComparisonComplete: () => void;
}

interface ComparisonConfig {
  strategyIds: string[];
  startDate: Date | null;
  endDate: Date | null;
  symbols: string[];
}

interface StrategyResult {
  total_return: number;
  annual_return: number;
  sharpe_ratio: number;
  max_drawdown: number;
  volatility: number;
  win_rate: number;
  total_trades: number;
  error?: string;
}

interface ComparisonMetric {
  best: [string, number];
  worst: [string, number];
  rankings: Array<[string, number]>;
}

interface ComparisonResult {
  strategies: Record<string, StrategyResult>;
  comparison: {
    total_return: ComparisonMetric;
    annual_return: ComparisonMetric;
    sharpe_ratio: ComparisonMetric;
    max_drawdown: ComparisonMetric;
    volatility: ComparisonMetric;
    win_rate: ComparisonMetric;
  };
  period: {
    start_date: string;
    end_date: string;
  };
}

const StrategyComparison: React.FC<StrategyComparisonProps> = ({
  onComparisonStart,
  onComparisonComplete
}) => {
  const [config, setConfig] = useState<ComparisonConfig>({
    strategyIds: [],
    startDate: new Date(Date.now() - 365 * 24 * 60 * 60 * 1000), // 1 year ago
    endDate: new Date(),
    symbols: ['AAPL']
  });

  interface Strategy {
    id: string;
    name: string;
    description?: string;
    rules: Array<{
      id: string;
      type: string;
      conditions: Array<{
        id: string;
        type: string;
        indicator: string;
        operator: string;
        value: number;
        timeframe: string;
      }>;
      logic: string;
    }>;
    risk_management: {
      position_size_percent: number;
      max_positions: number;
      use_trailing_stop: boolean;
    };
    active: boolean;
    created_at: string;
    updated_at: string;
    backtest_count: number;
  }

  const [strategies, setStrategies] = useState<Strategy[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ComparisonResult | null>(null);

  useEffect(() => {
    loadStrategies();
  }, []);

  const loadStrategies = async () => {
    try {
      const response = await fetch('/api/v1/strategies');
      if (response.ok) {
        const data = await response.json();
        console.log('Loaded strategies:', data.strategies);
        setStrategies(data.strategies || []);
      } else {
        console.error('Failed to load strategies:', response.statusText);
      }
    } catch (error) {
      console.error('Failed to load strategies:', error);
      // Fallback to mock strategy
      setStrategies([{
        id: 'mock_strategy_1',
        name: 'Simple Moving Average Crossover',
        description: 'Buy when 50-day SMA crosses above 200-day SMA, sell when it crosses below',
        rules: [
          {
            id: 'buy_rule_1',
            type: 'buy',
            conditions: [{
              id: 'buy_cond_1',
              type: 'indicator',
              indicator: 'SMA',
              operator: 'crosses_above',
              value: 200,
              timeframe: '1d'
            }],
            logic: 'and'
          },
          {
            id: 'sell_rule_1',
            type: 'sell',
            conditions: [{
              id: 'sell_cond_1',
              type: 'indicator',
              indicator: 'SMA',
              operator: 'crosses_below',
              value: 200,
              timeframe: '1d'
            }],
            logic: 'and'
          }
        ],
        risk_management: {
          position_size_percent: 10,
          max_positions: 5,
          use_trailing_stop: false
        },
        active: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        backtest_count: 0
      }]);
    }
  };


  const handleStrategyChange = (event: SelectChangeEvent<string[]>) => {
    const value = event.target.value;
    setConfig(prev => ({
      ...prev,
      strategyIds: typeof value === 'string' ? value.split(',') : value
    }));
  };

  const handleSymbolAdd = (symbol: string) => {
    if (symbol && !config.symbols.includes(symbol)) {
      setConfig(prev => ({
        ...prev,
        symbols: [...prev.symbols, symbol]
      }));
    }
  };

  const handleSymbolRemove = (symbolToRemove: string) => {
    setConfig(prev => ({
      ...prev,
      symbols: prev.symbols.filter(symbol => symbol !== symbolToRemove)
    }));
  };

  const runComparison = async () => {
    if (config.strategyIds.length < 2) {
      setError('Please select at least 2 strategies to compare');
      return;
    }

    if (config.strategyIds.length > 10) {
      setError('Maximum 10 strategies can be compared at once');
      return;
    }

    if (!config.startDate || !config.endDate) {
      setError('Please select start and end dates');
      return;
    }

    if (config.symbols.length === 0) {
      setError('Please add at least one symbol');
      return;
    }

    setIsRunning(true);
    setError(null);
    onComparisonStart();

    try {
      const response = await fetch('/api/v1/backtesting/compare', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          strategy_ids: config.strategyIds,
          start_date: config.startDate.toISOString(),
          end_date: config.endDate.toISOString(),
          symbols: config.symbols
        }),
      });

      if (response.ok) {
        const comparisonResult = await response.json();
        setResult(comparisonResult);
      } else {
        const errorData = await response.json();
        throw new Error(errorData.detail || 'Comparison failed');
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      setError(errorMessage);
    } finally {
      setIsRunning(false);
      onComparisonComplete();
    }
  };

  const formatPercentage = (value: number) => {
    return `${(value * 100).toFixed(2)}%`;
  };


  const getReturnColor = (value: number) => {
    if (value > 0) return 'success.main';
    if (value < 0) return 'error.main';
    return 'text.secondary';
  };

  const getRankIcon = (rank: number) => {
    switch (rank) {
      case 1:
        return <Star sx={{ color: 'gold' }} />;
      case 2:
        return <Star sx={{ color: 'silver' }} />;
      case 3:
        return <Star sx={{ color: '#CD7F32' }} />;
      default:
        return null;
    }
  };

  return (
    <LocalizationProvider dateAdapter={AdapterDateFns}>
      <Box sx={{ maxWidth: 1200, mx: 'auto' }}>
        {error && (
          <Alert severity="error" sx={{ mb: 3 }} onClose={() => setError(null)}>
            {error}
          </Alert>
        )}

        {/* Configuration Section */}
        <Card sx={{ mb: 3 }}>
          <CardContent>
            <Typography variant="h6" gutterBottom sx={{ display: 'flex', alignItems: 'center' }}>
              <Compare sx={{ mr: 1 }} />
              Strategy Comparison Setup
            </Typography>
            
            <Grid container spacing={3}>
              <Grid item xs={12}>
                <FormControl fullWidth>
                  <InputLabel>Select Strategies to Compare</InputLabel>
                  <Select
                    multiple
                    value={config.strategyIds}
                    onChange={handleStrategyChange}
                    input={<OutlinedInput label="Select Strategies to Compare" />}
                    renderValue={(selected) => (
                      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                        {selected.map((strategyId) => {
                          const strategy = strategies.find(s => s.id === strategyId);
                          return (
                            <Chip 
                              key={strategyId} 
                              label={strategy?.name || strategyId}
                              size="small"
                            />
                          );
                        })}
                      </Box>
                    )}
                  >
                    {strategies.map((strategy) => (
                      <MenuItem key={strategy.id} value={strategy.id}>
                        {strategy.name} - {strategy.description}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>

              <Grid item xs={12} md={4}>
                <DatePicker
                  label="Start Date"
                  value={config.startDate}
                  onChange={(date) => setConfig(prev => ({ ...prev, startDate: date }))}
                  slotProps={{
                    textField: {
                      fullWidth: true,
                      variant: 'outlined'
                    }
                  }}
                />
              </Grid>

              <Grid item xs={12} md={4}>
                <DatePicker
                  label="End Date"
                  value={config.endDate}
                  onChange={(date) => setConfig(prev => ({ ...prev, endDate: date }))}
                  slotProps={{
                    textField: {
                      fullWidth: true,
                      variant: 'outlined'
                    }
                  }}
                />
              </Grid>

              <Grid item xs={12} md={4}>
                <Button
                  variant="contained"
                  fullWidth
                  size="large"
                  startIcon={<Compare />}
                  onClick={runComparison}
                  disabled={isRunning || config.strategyIds.length < 2}
                  sx={{ height: '56px' }}
                >
                  {isRunning ? 'Running...' : 'Compare Strategies'}
                </Button>
              </Grid>

              <Grid item xs={12}>
                <Box>
                  <Typography variant="subtitle2" gutterBottom>
                    Test Symbols:
                  </Typography>
                  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mb: 2 }}>
                    {config.symbols.map((symbol) => (
                      <Chip
                        key={symbol}
                        label={symbol}
                        onDelete={() => handleSymbolRemove(symbol)}
                        color="primary"
                        variant="outlined"
                      />
                    ))}
                  </Box>
                  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                    {['AAPL', 'GOOGL', 'MSFT', 'TSLA', 'AMZN', 'NVDA'].map((symbol) => (
                      <Chip
                        key={symbol}
                        label={symbol}
                        onClick={() => handleSymbolAdd(symbol)}
                        variant="outlined"
                        disabled={config.symbols.includes(symbol)}
                        sx={{ cursor: 'pointer' }}
                      />
                    ))}
                  </Box>
                </Box>
              </Grid>
            </Grid>
          </CardContent>
        </Card>

        {isRunning && (
          <Card sx={{ mb: 3 }}>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Running Comparison...
              </Typography>
              <LinearProgress />
              <Typography variant="body2" sx={{ mt: 1 }} color="text.secondary">
                This may take a few minutes depending on the number of strategies and data range.
              </Typography>
            </CardContent>
          </Card>
        )}

        {/* Results Section */}
        {result && (
          <>
            {/* Summary Cards */}
            <Grid container spacing={3} sx={{ mb: 3 }}>
              <Grid item xs={12} md={3}>
                <Card>
                  <CardContent>
                    <Typography variant="h6" color="primary" gutterBottom>
                      Strategies Compared
                    </Typography>
                    <Typography variant="h4">
                      {Object.keys(result.strategies).length}
                    </Typography>
                  </CardContent>
                </Card>
              </Grid>
              <Grid item xs={12} md={3}>
                <Card>
                  <CardContent>
                    <Typography variant="h6" color="success.main" gutterBottom>
                      Best Performer
                    </Typography>
                    <Typography variant="h6">
                      {result.comparison.total_return?.best?.[0] && 
                        strategies.find(s => s.id === result.comparison.total_return.best[0])?.name
                      }
                    </Typography>
                    <Typography variant="body2" color="success.main">
                      {result.comparison.total_return?.best?.[1] && 
                        formatPercentage(result.comparison.total_return.best[1])
                      }
                    </Typography>
                  </CardContent>
                </Card>
              </Grid>
              <Grid item xs={12} md={3}>
                <Card>
                  <CardContent>
                    <Typography variant="h6" color="info.main" gutterBottom>
                      Best Sharpe
                    </Typography>
                    <Typography variant="h6">
                      {result.comparison.sharpe_ratio?.best?.[0] && 
                        strategies.find(s => s.id === result.comparison.sharpe_ratio.best[0])?.name
                      }
                    </Typography>
                    <Typography variant="body2" color="info.main">
                      {result.comparison.sharpe_ratio?.best?.[1]?.toFixed(2)}
                    </Typography>
                  </CardContent>
                </Card>
              </Grid>
              <Grid item xs={12} md={3}>
                <Card>
                  <CardContent>
                    <Typography variant="h6" color="warning.main" gutterBottom>
                      Lowest Drawdown
                    </Typography>
                    <Typography variant="h6">
                      {result.comparison.max_drawdown?.best?.[0] && 
                        strategies.find(s => s.id === result.comparison.max_drawdown.best[0])?.name
                      }
                    </Typography>
                    <Typography variant="body2" color="warning.main">
                      {result.comparison.max_drawdown?.best?.[1] && 
                        formatPercentage(result.comparison.max_drawdown.best[1])
                      }
                    </Typography>
                  </CardContent>
                </Card>
              </Grid>
            </Grid>

            {/* Detailed Comparison Table */}
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  Detailed Comparison Results
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                  Period: {result.period.start_date} to {result.period.end_date}
                </Typography>
                
                <TableContainer component={Paper} variant="outlined">
                  <Table>
                    <TableHead>
                      <TableRow>
                        <TableCell>Strategy</TableCell>
                        <TableCell align="right">Total Return</TableCell>
                        <TableCell align="right">Annual Return</TableCell>
                        <TableCell align="right">Sharpe Ratio</TableCell>
                        <TableCell align="right">Max Drawdown</TableCell>
                        <TableCell align="right">Volatility</TableCell>
                        <TableCell align="right">Win Rate</TableCell>
                        <TableCell align="right">Total Trades</TableCell>
                        <TableCell align="center">Status</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {Object.entries(result.strategies).map(([strategyId, strategyResult]: [string, any]) => {
                        const strategy = strategies.find(s => s.id === strategyId);
                        const hasError = 'error' in strategyResult;
                        
                        if (hasError) {
                          return (
                            <TableRow key={strategyId}>
                              <TableCell>
                                <Typography variant="subtitle2">
                                  {strategy?.name || 'Unknown Strategy'}
                                </Typography>
                              </TableCell>
                              <TableCell colSpan={7}>
                                <Alert severity="error" sx={{ my: 1 }}>
                                  {strategyResult.error}
                                </Alert>
                              </TableCell>
                              <TableCell align="center">
                                <Chip label="Failed" color="error" size="small" />
                              </TableCell>
                            </TableRow>
                          );
                        }

                        // Find rankings for this strategy
                        const totalReturnRank = result.comparison.total_return?.rankings?.findIndex(
                          ([id]: [string, number]) => id === strategyId
                        ) + 1;

                        return (
                          <TableRow key={strategyId} hover>
                            <TableCell>
                              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                {getRankIcon(totalReturnRank)}
                                <Box>
                                  <Typography variant="subtitle2">
                                    {strategy?.name || 'Unknown Strategy'}
                                  </Typography>
                                  <Typography variant="caption" color="text.secondary">
                                    Rank #{totalReturnRank}
                                  </Typography>
                                </Box>
                              </Box>
                            </TableCell>
                            <TableCell align="right">
                              <Typography 
                                variant="body2" 
                                color={getReturnColor(strategyResult.total_return || 0)}
                                sx={{ fontWeight: 'bold' }}
                              >
                                {formatPercentage(strategyResult.total_return || 0)}
                              </Typography>
                            </TableCell>
                            <TableCell align="right">
                              <Typography variant="body2">
                                {formatPercentage(strategyResult.annual_return || 0)}
                              </Typography>
                            </TableCell>
                            <TableCell align="right">
                              <Typography variant="body2">
                                {(strategyResult.sharpe_ratio || 0).toFixed(2)}
                              </Typography>
                            </TableCell>
                            <TableCell align="right">
                              <Typography variant="body2" color="error.main">
                                {formatPercentage(strategyResult.max_drawdown || 0)}
                              </Typography>
                            </TableCell>
                            <TableCell align="right">
                              <Typography variant="body2">
                                {formatPercentage(strategyResult.volatility || 0)}
                              </Typography>
                            </TableCell>
                            <TableCell align="right">
                              <Typography variant="body2">
                                {strategyResult.win_rate ? formatPercentage(strategyResult.win_rate) : 'N/A'}
                              </Typography>
                            </TableCell>
                            <TableCell align="right">
                              <Typography variant="body2">
                                {strategyResult.total_trades || 0}
                              </Typography>
                            </TableCell>
                            <TableCell align="center">
                              <Chip label="Success" color="success" size="small" />
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </TableContainer>
              </CardContent>
            </Card>

            {/* Rankings Summary */}
            <Card sx={{ mt: 3 }}>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  Performance Rankings
                </Typography>
                <Grid container spacing={3}>
                  {Object.entries(result.comparison).map(([metric, data]: [string, any]) => (
                    <Grid item xs={12} md={6} key={metric}>
                      <Box>
                        <Typography variant="subtitle1" gutterBottom sx={{ textTransform: 'capitalize' }}>
                          {metric.replace('_', ' ')}
                        </Typography>
                        {data.rankings?.slice(0, 3).map(([strategyId, value]: [string, number], index: number) => {
                          const strategy = strategies.find(s => s.id === strategyId);
                          return (
                            <Box key={strategyId} sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                {getRankIcon(index + 1)}
                                <Typography variant="body2">
                                  {strategy?.name || 'Unknown'}
                                </Typography>
                              </Box>
                              <Typography variant="body2" sx={{ fontWeight: 'bold' }}>
                                {metric.includes('rate') || metric.includes('return') || metric.includes('drawdown') || metric.includes('volatility')
                                  ? formatPercentage(value)
                                  : value.toFixed(2)
                                }
                              </Typography>
                            </Box>
                          );
                        })}
                      </Box>
                    </Grid>
                  ))}
                </Grid>
              </CardContent>
            </Card>
          </>
        )}
      </Box>
    </LocalizationProvider>
  );
};

export { StrategyComparison };
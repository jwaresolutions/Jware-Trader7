import React, { useState, useEffect, useCallback } from 'react';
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
  TextField,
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
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  IconButton,
  Accordion,
  AccordionSummary,
  AccordionDetails
} from '@mui/material';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';
import {
  TuneRounded,
  Add,
  Delete,
  ExpandMore,
  PlayArrow,
  Star,
  Assessment,
  Warning
} from '@mui/icons-material';

interface ParameterOptimizationProps {
  onOptimizationStart: () => void;
  onOptimizationComplete: () => void;
}

interface ParameterRange {
  name: string;
  type: 'range' | 'list';
  start?: number;
  end?: number;
  step?: number;
  values?: number[];
  default?: number;
}

interface OptimizationConfig {
  strategyId: string;
  startDate: Date | null;
  endDate: Date | null;
  symbols: string[];
  optimizationMetric: string;
  parameterRanges: Record<string, ParameterRange>;
}

interface OptimizationResult {
  best_result: {
    parameters: Record<string, number>;
    result: any;
    score: number;
  };
  all_results: Array<{
    parameters: Record<string, number>;
    result?: any;
    score?: number;
    error?: string;
  }>;
  optimization_metric: string;
  total_combinations: number;
}

const ParameterOptimization: React.FC<ParameterOptimizationProps> = ({
  onOptimizationStart,
  onOptimizationComplete
}) => {
  const [config, setConfig] = useState<OptimizationConfig>({
    strategyId: '',
    startDate: new Date(Date.now() - 365 * 24 * 60 * 60 * 1000), // 1 year ago
    endDate: new Date(),
    symbols: ['BTCUSD'],
    optimizationMetric: 'sharpe_ratio',
    parameterRanges: {}
  });

  const [strategies, setStrategies] = useState<any[]>([]);
  const [availableMetrics, setAvailableMetrics] = useState<any[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<OptimizationResult | null>(null);
  const [parameterDialogOpen, setParameterDialogOpen] = useState(false);
  const [newParameter, setNewParameter] = useState<ParameterRange>({
    name: '',
    type: 'range',
    start: 1,
    end: 10,
    step: 1,
    default: 5
  });
  const [estimatedCombinations, setEstimatedCombinations] = useState(0);

  const calculateEstimatedCombinations = useCallback(() => {
    let total = 1;
    Object.values(config.parameterRanges).forEach(param => {
      if (param.type === 'range' && param.start !== undefined && param.end !== undefined && param.step !== undefined) {
        const combinations = Math.floor((param.end - param.start) / param.step) + 1;
        total *= combinations;
      } else if (param.type === 'list' && param.values) {
        total *= param.values.length;
      }
    });
    setEstimatedCombinations(total);
  }, [config.parameterRanges]);

  useEffect(() => {
    loadStrategies();
    loadSupportedMetrics();
  }, []);

  useEffect(() => {
    calculateEstimatedCombinations();
  }, [calculateEstimatedCombinations]);

  const loadStrategies = async () => {
    try {
      // First, try to load from localStorage (from Strategy Builder)
      const localStrategies = localStorage.getItem('trading-strategies');
      let strategiesFromLocal: any[] = [];
      
      if (localStrategies) {
        try {
          strategiesFromLocal = JSON.parse(localStrategies);
        } catch (e) {
          console.error('Failed to parse local strategies:', e);
        }
      }

      // Try to load from API
      let strategiesFromAPI: any[] = [];
      try {
        const response = await fetch('/api/v1/strategies');
        if (response.ok) {
          const data = await response.json();
          strategiesFromAPI = data.strategies || [];
        }
      } catch (apiError) {
        console.log('API not available, using local strategies');
      }

      // Combine strategies from both sources
      const allStrategies = [
        ...strategiesFromAPI,
        ...strategiesFromLocal.map(strategy => ({
          id: strategy.id,
          name: strategy.name,
          description: strategy.description || ''
        }))
      ];

      // If no strategies from either source, use mock strategies
      if (allStrategies.length === 0) {
        setStrategies([
          {
            id: 'strategy_1',
            name: 'Simple Moving Average Crossover',
            description: 'Buy when 50-day SMA crosses above 200-day SMA, sell when it crosses below'
          },
          {
            id: 'strategy_2',
            name: 'RSI Oversold/Overbought',
            description: 'Buy when RSI < 30 (oversold), sell when RSI > 70 (overbought)'
          },
          {
            id: 'strategy_3',
            name: 'MACD Bullish/Bearish',
            description: 'Buy when MACD crosses above signal line, sell when it crosses below'
          }
        ]);
      } else {
        setStrategies(allStrategies);
      }
    } catch (error) {
      console.error('Failed to load strategies:', error);
      // Fallback to mock strategies
      setStrategies([
        {
          id: 'strategy_1',
          name: 'Simple Moving Average Crossover',
          description: 'Buy when 50-day SMA crosses above 200-day SMA, sell when it crosses below'
        },
        {
          id: 'strategy_2',
          name: 'RSI Oversold/Overbought',
          description: 'Buy when RSI < 30 (oversold), sell when RSI > 70 (overbought)'
        },
        {
          id: 'strategy_3',
          name: 'MACD Bullish/Bearish',
          description: 'Buy when MACD crosses above signal line, sell when it crosses below'
        }
      ]);
    }
  };

  const loadSupportedMetrics = async () => {
    try {
      const response = await fetch('/api/v1/backtesting/metrics/supported');
      if (response.ok) {
        const data = await response.json();
        setAvailableMetrics(data.optimization_metrics || []);
      } else {
        throw new Error('API not available');
      }
    } catch (error) {
      console.error('Failed to load metrics:', error);
      // Use default metrics
      setAvailableMetrics([
        {
          name: "total_return",
          description: "Total Return",
          higher_is_better: true
        },
        {
          name: "annual_return",
          description: "Annual Return",
          higher_is_better: true
        },
        {
          name: "sharpe_ratio",
          description: "Sharpe Ratio",
          higher_is_better: true
        },
        {
          name: "sortino_ratio",
          description: "Sortino Ratio",
          higher_is_better: true
        },
        {
          name: "max_drawdown",
          description: "Max Drawdown",
          higher_is_better: false
        },
        {
          name: "win_rate",
          description: "Win Rate",
          higher_is_better: true
        },
        {
          name: "profit_factor",
          description: "Profit Factor",
          higher_is_better: true
        }
      ]);
    }
  };

  const handleAddParameter = () => {
    if (!newParameter.name.trim()) {
      setError('Parameter name is required');
      return;
    }

    if (config.parameterRanges[newParameter.name]) {
      setError('Parameter name already exists');
      return;
    }

    setConfig(prev => ({
      ...prev,
      parameterRanges: {
        ...prev.parameterRanges,
        [newParameter.name]: { ...newParameter }
      }
    }));

    setNewParameter({
      name: '',
      type: 'range',
      start: 1,
      end: 10,
      step: 1,
      default: 5
    });
    setParameterDialogOpen(false);
  };

  const handleRemoveParameter = (paramName: string) => {
    setConfig(prev => {
      const newRanges = { ...prev.parameterRanges };
      delete newRanges[paramName];
      return {
        ...prev,
        parameterRanges: newRanges
      };
    });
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

  const runOptimization = async () => {
    if (!config.strategyId) {
      setError('Please select a strategy');
      return;
    }

    if (!config.startDate || !config.endDate) {
      setError('Please select start and end dates');
      return;
    }

    if (Object.keys(config.parameterRanges).length === 0) {
      setError('Please add at least one parameter to optimize');
      return;
    }

    if (estimatedCombinations > 1000) {
      setError(`Too many parameter combinations (${estimatedCombinations}). Maximum allowed is 1000.`);
      return;
    }

    setIsRunning(true);
    setError(null);
    onOptimizationStart();

    try {
      // Simulate optimization delay
      await new Promise(resolve => setTimeout(resolve, 3000));
      
      // Generate mock optimization results
      const mockResult = generateMockOptimizationResult(
        config.parameterRanges,
        config.optimizationMetric,
        estimatedCombinations
      );
      
      setResult(mockResult);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      setError(errorMessage);
    } finally {
      setIsRunning(false);
      onOptimizationComplete();
    }
  };

  // Generate mock optimization results
  const generateMockOptimizationResult = (
    parameterRanges: Record<string, ParameterRange>,
    optimizationMetric: string,
    totalCombinations: number
  ): OptimizationResult => {
    const allResults: any[] = [];
    const paramNames = Object.keys(parameterRanges);
    
    // Generate random parameter combinations
    for (let i = 0; i < Math.min(totalCombinations, 50); i++) {
      const parameters: Record<string, number> = {};
      
      // Generate random values for each parameter
      paramNames.forEach(paramName => {
        const param = parameterRanges[paramName];
        if (param.type === 'range' && param.start !== undefined && param.end !== undefined) {
          parameters[paramName] = param.start + Math.random() * (param.end - param.start);
        } else if (param.type === 'list' && param.values) {
          parameters[paramName] = param.values[Math.floor(Math.random() * param.values.length)];
        }
      });
      
      // Generate mock backtest result
      const totalReturn = Math.random() * 1.2 - 0.4; // -40% to +80%
      const volatility = 0.1 + Math.random() * 0.4;
      const sharpeRatio = totalReturn / volatility;
      const maxDrawdown = 0.05 + Math.random() * 0.3;
      
      // Calculate score based on optimization metric
      let score = 0;
      switch (optimizationMetric) {
        case 'total_return':
          score = totalReturn;
          break;
        case 'annual_return':
          score = Math.pow(1 + totalReturn, 365.25 / Math.abs((config.endDate!.getTime() - config.startDate!.getTime()) / (1000 * 60 * 60 * 24))) - 1;
          break;
        case 'sharpe_ratio':
          score = sharpeRatio;
          break;
        case 'max_drawdown':
          score = maxDrawdown; // Lower is better for drawdown
          break;
        case 'win_rate':
          score = 0.3 + Math.random() * 0.4; // 30% to 70%
          break;
        case 'profit_factor':
          score = 0.8 + Math.random() * 2.2; // 0.8 to 3.0
          break;
        default:
          score = sharpeRatio;
      }
      
      allResults.push({
        parameters,
        result: {
          total_return: totalReturn,
          annual_return: Math.pow(1 + totalReturn, 365.25 / Math.abs((config.endDate!.getTime() - config.startDate!.getTime()) / (1000 * 60 * 60 * 24))) - 1,
          sharpe_ratio: sharpeRatio,
          max_drawdown: maxDrawdown,
          win_rate: 0.3 + Math.random() * 0.4,
          profit_factor: 0.8 + Math.random() * 2.2,
          total_trades: Math.floor(20 + Math.random() * 100),
          volatility: volatility
        },
        score
      });
    }
    
    // Sort results by score (higher is better for most metrics, lower for drawdown)
    allResults.sort((a, b) => {
      return optimizationMetric === 'max_drawdown' ? a.score - b.score : b.score - a.score;
    });
    
    return {
      best_result: allResults[0],
      all_results: allResults,
      optimization_metric: optimizationMetric,
      total_combinations: allResults.length
    };
  };

  const formatPercentage = (value: number) => {
    return `${(value * 100).toFixed(2)}%`;
  };

  const getMetricFormatted = (metric: string, value: number) => {
    if (metric.includes('rate') || metric.includes('return') || metric.includes('drawdown') || metric.includes('volatility')) {
      return formatPercentage(value);
    }
    return value.toFixed(2);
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
              <TuneRounded sx={{ mr: 1 }} />
              Parameter Optimization Setup
            </Typography>
            
            <Grid container spacing={3}>
              <Grid item xs={12}>
                <FormControl fullWidth>
                  <InputLabel>Select Strategy</InputLabel>
                  <Select
                    value={config.strategyId}
                    label="Select Strategy"
                    onChange={(e) => setConfig(prev => ({ ...prev, strategyId: e.target.value }))}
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
                <FormControl fullWidth>
                  <InputLabel>Optimization Metric</InputLabel>
                  <Select
                    value={config.optimizationMetric}
                    label="Optimization Metric"
                    onChange={(e) => setConfig(prev => ({ ...prev, optimizationMetric: e.target.value }))}
                  >
                    {availableMetrics.map((metric) => (
                      <MenuItem key={metric.name} value={metric.name}>
                        {metric.description}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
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
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <Box>
                      <Typography variant="caption" color="textSecondary" sx={{ fontWeight: 'bold' }}>
                        📊 Stocks:
                      </Typography>
                      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mt: 0.5 }}>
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
                    
                    <Box>
                      <Typography variant="caption" color="textSecondary" sx={{ fontWeight: 'bold' }}>
                        ₿ Cryptocurrency:
                      </Typography>
                      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mt: 0.5 }}>
                        {['BTCUSD', 'ETHUSD', 'ADAUSD', 'SOLUSD', 'DOTUSD', 'AVAXUSD'].map((symbol) => (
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
                    
                    <Box>
                      <Typography variant="caption" color="textSecondary" sx={{ fontWeight: 'bold' }}>
                        💱 Forex:
                      </Typography>
                      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mt: 0.5 }}>
                        {['EURUSD', 'GBPUSD', 'USDJPY', 'AUDUSD', 'USDCAD', 'NZDUSD'].map((symbol) => (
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
                  </Box>
                </Box>
              </Grid>
            </Grid>
          </CardContent>
        </Card>

        {/* Parameter Configuration */}
        <Card sx={{ mb: 3 }}>
          <CardContent>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
              <Typography variant="h6">
                Parameter Ranges
              </Typography>
              <Button
                variant="contained"
                startIcon={<Add />}
                onClick={() => setParameterDialogOpen(true)}
              >
                Add Parameter
              </Button>
            </Box>

            {Object.keys(config.parameterRanges).length === 0 ? (
              <Alert severity="info">
                No parameters configured. Add parameters to optimize your strategy.
              </Alert>
            ) : (
              <>
                <Grid container spacing={2}>
                  {Object.entries(config.parameterRanges).map(([name, param]) => (
                    <Grid item xs={12} md={6} key={name}>
                      <Card variant="outlined">
                        <CardContent>
                          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                            <Typography variant="subtitle1" sx={{ fontWeight: 'bold' }}>
                              {name}
                            </Typography>
                            <IconButton
                              size="small"
                              color="error"
                              onClick={() => handleRemoveParameter(name)}
                            >
                              <Delete />
                            </IconButton>
                          </Box>
                          
                          {param.type === 'range' ? (
                            <Typography variant="body2" color="text.secondary">
                              Range: {param.start} to {param.end} (step: {param.step})
                            </Typography>
                          ) : (
                            <Typography variant="body2" color="text.secondary">
                              Values: {param.values?.join(', ')}
                            </Typography>
                          )}
                          
                          <Chip
                            label={param.type}
                            size="small"
                            color={param.type === 'range' ? 'primary' : 'secondary'}
                            sx={{ mt: 1 }}
                          />
                        </CardContent>
                      </Card>
                    </Grid>
                  ))}
                </Grid>

                <Box sx={{ mt: 3, p: 2, bgcolor: 'background.default', borderRadius: 1 }}>
                  <Typography variant="body2" color="text.secondary">
                    <strong>Estimated Combinations:</strong> {estimatedCombinations.toLocaleString()}
                  </Typography>
                  {estimatedCombinations > 100 && (
                    <Typography variant="body2" color="warning.main" sx={{ mt: 1 }}>
                      <Warning sx={{ fontSize: 16, mr: 0.5, verticalAlign: 'middle' }} />
                      Large number of combinations may take significant time to complete.
                    </Typography>
                  )}
                  {estimatedCombinations > 1000 && (
                    <Typography variant="body2" color="error.main" sx={{ mt: 1 }}>
                      Too many combinations! Please reduce parameter ranges (maximum: 1000).
                    </Typography>
                  )}
                </Box>
              </>
            )}
          </CardContent>
        </Card>

        {/* Run Optimization */}
        <Box sx={{ textAlign: 'center', mb: 3 }}>
          <Button
            variant="contained"
            size="large"
            startIcon={<PlayArrow />}
            onClick={runOptimization}
            disabled={isRunning || !config.strategyId || Object.keys(config.parameterRanges).length === 0 || estimatedCombinations > 1000}
            sx={{ minWidth: 250 }}
          >
            {isRunning ? 'Running Optimization...' : 'Start Optimization'}
          </Button>
        </Box>

        {isRunning && (
          <Card sx={{ mb: 3 }}>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Optimization in Progress...
              </Typography>
              <LinearProgress />
              <Typography variant="body2" sx={{ mt: 1 }} color="text.secondary">
                Testing {estimatedCombinations} parameter combinations. This may take several minutes.
              </Typography>
            </CardContent>
          </Card>
        )}

        {/* Results Section */}
        {result && (
          <>
            {/* Best Result Card */}
            <Card sx={{ mb: 3 }}>
              <CardContent>
                <Typography variant="h6" gutterBottom sx={{ display: 'flex', alignItems: 'center' }}>
                  <Star sx={{ mr: 1, color: 'gold' }} />
                  Best Result
                </Typography>
                
                <Grid container spacing={3}>
                  <Grid item xs={12} md={6}>
                    <Typography variant="subtitle1" gutterBottom color="primary">
                      Optimal Parameters
                    </Typography>
                    {Object.entries(result.best_result.parameters).map(([name, value]) => (
                      <Box key={name} sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                        <Typography variant="body2">{name}:</Typography>
                        <Typography variant="body2" sx={{ fontWeight: 'bold' }}>
                          {value}
                        </Typography>
                      </Box>
                    ))}
                  </Grid>
                  
                  <Grid item xs={12} md={6}>
                    <Typography variant="subtitle1" gutterBottom color="success.main">
                      Performance Metrics
                    </Typography>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                      <Typography variant="body2">Optimization Score:</Typography>
                      <Typography variant="body2" sx={{ fontWeight: 'bold', color: 'success.main' }}>
                        {getMetricFormatted(result.optimization_metric, result.best_result.score)}
                      </Typography>
                    </Box>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                      <Typography variant="body2">Total Return:</Typography>
                      <Typography variant="body2" sx={{ fontWeight: 'bold' }}>
                        {formatPercentage(result.best_result.result.total_return || 0)}
                      </Typography>
                    </Box>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                      <Typography variant="body2">Sharpe Ratio:</Typography>
                      <Typography variant="body2" sx={{ fontWeight: 'bold' }}>
                        {(result.best_result.result.sharpe_ratio || 0).toFixed(2)}
                      </Typography>
                    </Box>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                      <Typography variant="body2">Max Drawdown:</Typography>
                      <Typography variant="body2" sx={{ fontWeight: 'bold', color: 'error.main' }}>
                        {formatPercentage(result.best_result.result.max_drawdown || 0)}
                      </Typography>
                    </Box>
                  </Grid>
                </Grid>
              </CardContent>
            </Card>

            {/* Optimization Summary */}
            <Card sx={{ mb: 3 }}>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  Optimization Summary
                </Typography>
                
                <Grid container spacing={3}>
                  <Grid item xs={12} md={3}>
                    <Box sx={{ textAlign: 'center' }}>
                      <Typography variant="h4" color="primary">
                        {result.total_combinations}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        Total Combinations
                      </Typography>
                    </Box>
                  </Grid>
                  <Grid item xs={12} md={3}>
                    <Box sx={{ textAlign: 'center' }}>
                      <Typography variant="h4" color="success.main">
                        {result.all_results.filter(r => !r.error).length}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        Successful Tests
                      </Typography>
                    </Box>
                  </Grid>
                  <Grid item xs={12} md={3}>
                    <Box sx={{ textAlign: 'center' }}>
                      <Typography variant="h4" color="error.main">
                        {result.all_results.filter(r => r.error).length}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        Failed Tests
                      </Typography>
                    </Box>
                  </Grid>
                  <Grid item xs={12} md={3}>
                    <Box sx={{ textAlign: 'center' }}>
                      <Typography variant="h4" color="info.main">
                        {result.optimization_metric.replace('_', ' ')}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        Optimization Metric
                      </Typography>
                    </Box>
                  </Grid>
                </Grid>
              </CardContent>
            </Card>

            {/* Detailed Results */}
            <Accordion>
              <AccordionSummary expandIcon={<ExpandMore />}>
                <Typography sx={{ display: 'flex', alignItems: 'center' }}>
                  <Assessment sx={{ mr: 1 }} />
                  Detailed Results ({result.all_results.length} combinations)
                </Typography>
              </AccordionSummary>
              <AccordionDetails>
                <TableContainer component={Paper} variant="outlined">
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Rank</TableCell>
                        {Object.keys(result.best_result.parameters).map(param => (
                          <TableCell key={param} align="right">{param}</TableCell>
                        ))}
                        <TableCell align="right">Score</TableCell>
                        <TableCell align="right">Total Return</TableCell>
                        <TableCell align="right">Sharpe Ratio</TableCell>
                        <TableCell align="center">Status</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {result.all_results
                        .filter(r => !r.error)
                        .sort((a, b) => {
                          const aScore = a.score || 0;
                          const bScore = b.score || 0;
                          return result.optimization_metric === 'max_drawdown' ? aScore - bScore : bScore - aScore;
                        })
                        .slice(0, 20)
                        .map((res, index) => (
                          <TableRow key={index} hover>
                            <TableCell>
                              <Box sx={{ display: 'flex', alignItems: 'center' }}>
                                {index < 3 && <Star sx={{ color: index === 0 ? 'gold' : index === 1 ? 'silver' : '#CD7F32', mr: 1 }} />}
                                #{index + 1}
                              </Box>
                            </TableCell>
                            {Object.keys(result.best_result.parameters).map(param => (
                              <TableCell key={param} align="right">
                                {res.parameters[param]}
                              </TableCell>
                            ))}
                            <TableCell align="right">
                              <Typography sx={{ fontWeight: 'bold' }}>
                                {res.score ? getMetricFormatted(result.optimization_metric, res.score) : 'N/A'}
                              </Typography>
                            </TableCell>
                            <TableCell align="right">
                              {res.result ? formatPercentage(res.result.total_return || 0) : 'N/A'}
                            </TableCell>
                            <TableCell align="right">
                              {res.result ? (res.result.sharpe_ratio || 0).toFixed(2) : 'N/A'}
                            </TableCell>
                            <TableCell align="center">
                              <Chip label="Success" color="success" size="small" />
                            </TableCell>
                          </TableRow>
                        ))}
                    </TableBody>
                  </Table>
                </TableContainer>
                
                {result.all_results.filter(r => r.error).length > 0 && (
                  <Alert severity="warning" sx={{ mt: 2 }}>
                    {result.all_results.filter(r => r.error).length} combinations failed to execute.
                  </Alert>
                )}
              </AccordionDetails>
            </Accordion>
          </>
        )}

        {/* Add Parameter Dialog */}
        <Dialog
          open={parameterDialogOpen}
          onClose={() => setParameterDialogOpen(false)}
          maxWidth="sm"
          fullWidth
        >
          <DialogTitle>Add Parameter Range</DialogTitle>
          <DialogContent>
            <Grid container spacing={3} sx={{ mt: 1 }}>
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  label="Parameter Name"
                  value={newParameter.name}
                  onChange={(e) => setNewParameter(prev => ({ ...prev, name: e.target.value }))}
                  helperText="e.g., sma_period, rsi_threshold, stop_loss_pct"
                />
              </Grid>
              
              <Grid item xs={12}>
                <FormControl fullWidth>
                  <InputLabel>Parameter Type</InputLabel>
                  <Select
                    value={newParameter.type}
                    label="Parameter Type"
                    onChange={(e) => setNewParameter(prev => ({ 
                      ...prev, 
                      type: e.target.value as 'range' | 'list' 
                    }))}
                  >
                    <MenuItem value="range">Range (start, end, step)</MenuItem>
                    <MenuItem value="list">List of values</MenuItem>
                  </Select>
                </FormControl>
              </Grid>

              {newParameter.type === 'range' ? (
                <>
                  <Grid item xs={4}>
                    <TextField
                      fullWidth
                      label="Start"
                      type="number"
                      value={newParameter.start || ''}
                      onChange={(e) => setNewParameter(prev => ({ 
                        ...prev, 
                        start: parseFloat(e.target.value) 
                      }))}
                    />
                  </Grid>
                  <Grid item xs={4}>
                    <TextField
                      fullWidth
                      label="End"
                      type="number"
                      value={newParameter.end || ''}
                      onChange={(e) => setNewParameter(prev => ({ 
                        ...prev, 
                        end: parseFloat(e.target.value) 
                      }))}
                    />
                  </Grid>
                  <Grid item xs={4}>
                    <TextField
                      fullWidth
                      label="Step"
                      type="number"
                      value={newParameter.step || ''}
                      onChange={(e) => setNewParameter(prev => ({ 
                        ...prev, 
                        step: parseFloat(e.target.value) 
                      }))}
                    />
                  </Grid>
                </>
              ) : (
                <Grid item xs={12}>
                  <TextField
                    fullWidth
                    label="Values (comma-separated)"
                    placeholder="10, 20, 30, 50"
                    onChange={(e) => {
                      const values = e.target.value
                        .split(',')
                        .map(v => parseFloat(v.trim()))
                        .filter(v => !isNaN(v));
                      setNewParameter(prev => ({ ...prev, values }));
                    }}
                    helperText="Enter numeric values separated by commas"
                  />
                </Grid>
              )}
            </Grid>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setParameterDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleAddParameter} variant="contained">Add Parameter</Button>
          </DialogActions>
        </Dialog>
      </Box>
    </LocalizationProvider>
  );
};

export { ParameterOptimization };

import React, { useState, useEffect } from 'react';
import {
  Box,
  Card,
  CardContent,
  Typography,
  Grid,
  TextField,
  Button,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Chip,
  Alert,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  Switch,
  FormControlLabel,
  InputAdornment,
  Divider
} from '@mui/material';
import {
  PlayArrow,
  ExpandMore,
  Settings,
  TrendingUp,
  Schedule
} from '@mui/icons-material';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';

interface BacktestResult {
  performance: {
    total_return: number;
    sharpe_ratio: number;
    max_drawdown: number;
    win_rate: number;
    trades_count: number;
  };
  trades: Array<{
    symbol: string;
    side: 'buy' | 'sell';
    entry_price: number;
    exit_price: number;
    entry_time: string;
    exit_time: string;
    profit_loss: number;
    profit_loss_pct: number;
  }>;
}

interface BacktestRunnerProps {
  onBacktestStart: () => void;
  onBacktestComplete: (result: BacktestResult) => void;
  onBacktestError: (error: string) => void;
}

interface BacktestConfig {
  strategyId: string;
  startDate: Date | null;
  endDate: Date | null;
  initialCapital: number;
  symbols: string[];
  commission: number;
  slippage: number;
  slippageModel: string;
  maxPositionSize: number;
  enableShorting: boolean;
  enableOptions: boolean;
  enableCrypto: boolean;
}

const BacktestRunner: React.FC<BacktestRunnerProps> = ({
  onBacktestStart,
  onBacktestComplete,
  onBacktestError
}) => {
  const [config, setConfig] = useState<BacktestConfig>({
    strategyId: '',
    startDate: new Date(Date.now() - 365 * 24 * 60 * 60 * 1000), // 1 year ago
    endDate: new Date(),
    initialCapital: 100000,
    symbols: ['AAPL'],
    commission: 0.001,
    slippage: 0.0005,
    slippageModel: 'fixed',
    maxPositionSize: 0.1,
    enableShorting: false,
    enableOptions: false,
    enableCrypto: false
  });

  interface Strategy {
    id: string;
    name: string;
    description?: string;
    rules: {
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
    }[];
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
  const [symbolInput, setSymbolInput] = useState('');

  // Load strategies and symbols on component mount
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
      // Fallback to mock strategies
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


  const handleConfigChange = (field: keyof BacktestConfig, value: any) => {
    setConfig(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const handleSymbolAdd = () => {
    const symbol = symbolInput.toUpperCase().trim();
    if (symbol && !config.symbols.includes(symbol)) {
      setConfig(prev => ({
        ...prev,
        symbols: [...prev.symbols, symbol]
      }));
      setSymbolInput('');
    }
  };

  const handleSymbolRemove = (symbolToRemove: string) => {
    setConfig(prev => ({
      ...prev,
      symbols: prev.symbols.filter(symbol => symbol !== symbolToRemove)
    }));
  };

  const handleQuickBacktest = async () => {
    if (!config.strategyId) {
      setError('Please select a strategy');
      return;
    }

    setIsRunning(true);
    setError(null);
    onBacktestStart();

    try {
      const response = await fetch('/api/v1/backtesting/quick', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          strategy_id: config.strategyId,
          symbol: config.symbols[0] || 'AAPL',
          days_back: 365,
          initial_capital: config.initialCapital
        }),
      });

      if (response.ok) {
        const result = await response.json();
        onBacktestComplete(result);
      } else {
        const errorData = await response.json();
        throw new Error(errorData.detail || 'Backtest failed');
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      setError(errorMessage);
      onBacktestError(errorMessage);
    } finally {
      setIsRunning(false);
    }
  };

  const handleFullBacktest = async () => {
    if (!config.strategyId || !config.startDate || !config.endDate) {
      setError('Please fill in all required fields');
      return;
    }

    if (config.symbols.length === 0) {
      setError('Please add at least one symbol');
      return;
    }

    setIsRunning(true);
    setError(null);
    onBacktestStart();

    try {
      const response = await fetch('/api/v1/backtesting/run', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          strategy_id: config.strategyId,
          start_date: config.startDate.toISOString(),
          end_date: config.endDate.toISOString(),
          initial_capital: config.initialCapital,
          symbols: config.symbols,
          config_overrides: {
            commission_rate: config.commission,
            slippage_rate: config.slippage,
            slippage_model: config.slippageModel,
            max_position_size: config.maxPositionSize,
            enable_shorting: config.enableShorting,
            enable_options: config.enableOptions,
            enable_crypto: config.enableCrypto
          }
        }),
      });

      if (response.ok) {
        const result = await response.json();
        onBacktestComplete(result);
      } else {
        const errorData = await response.json();
        throw new Error(errorData.detail || 'Backtest failed');
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      setError(errorMessage);
      onBacktestError(errorMessage);
    } finally {
      setIsRunning(false);
    }
  };

  return (
    <LocalizationProvider dateAdapter={AdapterDateFns}>
      <Box sx={{ maxWidth: 1000, mx: 'auto' }}>
        {error && (
          <Alert severity="error" sx={{ mb: 3 }} onClose={() => setError(null)}>
            {error}
          </Alert>
        )}

        {/* Strategy Selection */}
        <Card sx={{ mb: 3 }}>
          <CardContent>
            <Typography variant="h6" gutterBottom sx={{ display: 'flex', alignItems: 'center' }}>
              <TrendingUp sx={{ mr: 1 }} />
              Strategy Selection
            </Typography>
            
            <FormControl fullWidth>
              <InputLabel>Select Strategy</InputLabel>
              <Select
                value={config.strategyId}
                label="Select Strategy"
                onChange={(e) => handleConfigChange('strategyId', e.target.value)}
              >
                {strategies.map((strategy) => (
                  <MenuItem key={strategy.id} value={strategy.id}>
                    {strategy.name} - {strategy.description}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </CardContent>
        </Card>

        {/* Quick Actions */}
        <Card sx={{ mb: 3 }}>
          <CardContent>
            <Typography variant="h6" gutterBottom>
              Quick Actions
            </Typography>
            <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
              <Button
                variant="contained"
                startIcon={<PlayArrow />}
                onClick={handleQuickBacktest}
                disabled={isRunning || !config.strategyId}
              >
                Quick Backtest (1 Year)
              </Button>
              <Button
                variant="outlined"
                onClick={() => {
                  setConfig(prev => ({
                    ...prev,
                    startDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
                    endDate: new Date()
                  }));
                }}
              >
                Set 30 Days
              </Button>
              <Button
                variant="outlined"
                onClick={() => {
                  setConfig(prev => ({
                    ...prev,
                    startDate: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000),
                    endDate: new Date()
                  }));
                }}
              >
                Set 90 Days
              </Button>
            </Box>
          </CardContent>
        </Card>

        {/* Configuration Accordions */}
        
        {/* Basic Configuration */}
        <Accordion defaultExpanded>
          <AccordionSummary expandIcon={<ExpandMore />}>
            <Typography sx={{ display: 'flex', alignItems: 'center' }}>
              <Schedule sx={{ mr: 1 }} />
              Basic Configuration
            </Typography>
          </AccordionSummary>
          <AccordionDetails>
            <Grid container spacing={3}>
              <Grid item xs={12} md={6}>
                <DatePicker
                  label="Start Date"
                  value={config.startDate}
                  onChange={(date) => handleConfigChange('startDate', date)}
                  slotProps={{
                    textField: {
                      fullWidth: true,
                      variant: 'outlined'
                    }
                  }}
                />
              </Grid>
              <Grid item xs={12} md={6}>
                <DatePicker
                  label="End Date"
                  value={config.endDate}
                  onChange={(date) => handleConfigChange('endDate', date)}
                  slotProps={{
                    textField: {
                      fullWidth: true,
                      variant: 'outlined'
                    }
                  }}
                />
              </Grid>
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  label="Initial Capital"
                  type="number"
                  value={config.initialCapital}
                  onChange={(e) => handleConfigChange('initialCapital', parseFloat(e.target.value))}
                  InputProps={{
                    startAdornment: <InputAdornment position="start">$</InputAdornment>,
                  }}
                />
              </Grid>
            </Grid>
          </AccordionDetails>
        </Accordion>

        {/* Symbols Configuration */}
        <Accordion>
          <AccordionSummary expandIcon={<ExpandMore />}>
            <Typography>Symbols & Assets</Typography>
          </AccordionSummary>
          <AccordionDetails>
            <Box sx={{ mb: 2 }}>
              <TextField
                fullWidth
                label="Add Symbol"
                value={symbolInput}
                onChange={(e) => setSymbolInput(e.target.value.toUpperCase())}
                onKeyPress={(e) => {
                  if (e.key === 'Enter') {
                    handleSymbolAdd();
                  }
                }}
                InputProps={{
                  endAdornment: (
                    <InputAdornment position="end">
                      <Button onClick={handleSymbolAdd}>Add</Button>
                    </InputAdornment>
                  ),
                }}
                helperText="Enter symbol and press Enter or click Add"
              />
            </Box>
            
            <Box sx={{ mb: 2 }}>
              <Typography variant="subtitle2" gutterBottom>
                Selected Symbols:
              </Typography>
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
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
            </Box>

            <Divider sx={{ my: 2 }} />

            <Typography variant="subtitle2" gutterBottom>
              Popular Symbols:
            </Typography>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
              {['AAPL', 'GOOGL', 'MSFT', 'TSLA', 'AMZN', 'NVDA'].map((symbol) => (
                <Chip
                  key={symbol}
                  label={symbol}
                  onClick={() => {
                    if (!config.symbols.includes(symbol)) {
                      handleConfigChange('symbols', [...config.symbols, symbol]);
                    }
                  }}
                  variant="outlined"
                  disabled={config.symbols.includes(symbol)}
                />
              ))}
            </Box>
          </AccordionDetails>
        </Accordion>

        {/* Advanced Configuration */}
        <Accordion>
          <AccordionSummary expandIcon={<ExpandMore />}>
            <Typography sx={{ display: 'flex', alignItems: 'center' }}>
              <Settings sx={{ mr: 1 }} />
              Advanced Configuration
            </Typography>
          </AccordionSummary>
          <AccordionDetails>
            <Grid container spacing={3}>
              <Grid item xs={12} md={6}>
                <TextField
                  fullWidth
                  label="Commission Rate"
                  type="number"
                  value={config.commission}
                  onChange={(e) => handleConfigChange('commission', parseFloat(e.target.value))}
                  InputProps={{
                    endAdornment: <InputAdornment position="end">%</InputAdornment>,
                  }}
                  helperText="Commission per trade (e.g., 0.001 = 0.1%)"
                />
              </Grid>
              <Grid item xs={12} md={6}>
                <TextField
                  fullWidth
                  label="Slippage Rate"
                  type="number"
                  value={config.slippage}
                  onChange={(e) => handleConfigChange('slippage', parseFloat(e.target.value))}
                  InputProps={{
                    endAdornment: <InputAdornment position="end">%</InputAdornment>,
                  }}
                  helperText="Market impact (e.g., 0.0005 = 0.05%)"
                />
              </Grid>
              <Grid item xs={12} md={6}>
                <FormControl fullWidth>
                  <InputLabel>Slippage Model</InputLabel>
                  <Select
                    value={config.slippageModel}
                    label="Slippage Model"
                    onChange={(e) => handleConfigChange('slippageModel', e.target.value)}
                  >
                    <MenuItem value="fixed">Fixed</MenuItem>
                    <MenuItem value="linear">Linear</MenuItem>
                    <MenuItem value="sqrt">Square Root</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} md={6}>
                <TextField
                  fullWidth
                  label="Max Position Size"
                  type="number"
                  value={config.maxPositionSize}
                  onChange={(e) => handleConfigChange('maxPositionSize', parseFloat(e.target.value))}
                  InputProps={{
                    endAdornment: <InputAdornment position="end">%</InputAdornment>,
                  }}
                  helperText="Maximum position as % of portfolio"
                />
              </Grid>
              <Grid item xs={12}>
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>
                  <FormControlLabel
                    control={
                      <Switch
                        checked={config.enableShorting}
                        onChange={(e) => handleConfigChange('enableShorting', e.target.checked)}
                      />
                    }
                    label="Enable Short Selling"
                  />
                  <FormControlLabel
                    control={
                      <Switch
                        checked={config.enableOptions}
                        onChange={(e) => handleConfigChange('enableOptions', e.target.checked)}
                      />
                    }
                    label="Enable Options Trading"
                  />
                  <FormControlLabel
                    control={
                      <Switch
                        checked={config.enableCrypto}
                        onChange={(e) => handleConfigChange('enableCrypto', e.target.checked)}
                      />
                    }
                    label="Enable Cryptocurrency"
                  />
                </Box>
              </Grid>
            </Grid>
          </AccordionDetails>
        </Accordion>

        {/* Run Backtest Button */}
        <Box sx={{ mt: 3, textAlign: 'center' }}>
          <Button
            variant="contained"
            size="large"
            startIcon={<PlayArrow />}
            onClick={handleFullBacktest}
            disabled={isRunning || !config.strategyId}
            sx={{ minWidth: 200 }}
          >
            {isRunning ? 'Running...' : 'Run Full Backtest'}
          </Button>
        </Box>
      </Box>
    </LocalizationProvider>
  );
};

export { BacktestRunner };
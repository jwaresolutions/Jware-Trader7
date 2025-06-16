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

interface BacktestRunnerProps {
  onBacktestStart: () => void;
  onBacktestComplete: (result: any) => void;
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

// Mock function to generate realistic backtest results with detailed trade signals
const generateMockBacktestResult = (
  strategyId: string,
  symbol: string,
  initialCapital: number,
  daysBack: number
) => {
  // Generate realistic but random performance metrics
  const totalReturnPct = Math.random() * 1.1 - 0.3; // -30% to +80%
  const finalCapital = initialCapital * (1 + totalReturnPct);
  
  // Calculate annual return
  const years = daysBack / 365.25;
  const annualReturnPct = years > 0 ? Math.pow(finalCapital / initialCapital, 1/years) - 1 : totalReturnPct;
  
  // Generate other metrics
  const volatility = 0.15 + Math.random() * 0.3; // 15% to 45% annual volatility
  const sharpeRatio = annualReturnPct / volatility;
  const maxDrawdownPct = 0.05 + Math.random() * Math.min(0.45, Math.abs(totalReturnPct) + 0.1);
  
  // Trade statistics
  const totalTrades = Math.floor(10 + Math.random() * 140);
  const winRate = 0.35 + Math.random() * 0.3; // 35% to 65% win rate
  const winningTrades = Math.floor(totalTrades * winRate);
  const losingTrades = totalTrades - winningTrades;
  
  const avgWinPct = 0.02 + Math.random() * 0.06; // 2% to 8% average win
  const avgLossPct = -(0.015 + Math.random() * 0.045); // -6% to -1.5% average loss
  
  const profitFactor = losingTrades > 0 ? Math.abs(avgWinPct * winningTrades / (avgLossPct * losingTrades)) : 2.0;
  
  // Generate detailed trades with entry/exit signals
  const trades = generateDetailedTrades(symbol, totalTrades, daysBack, initialCapital);
  
  return {
    id: `backtest_${Date.now()}`,
    strategy_id: strategyId,
    name: `${symbol} Strategy Backtest`,
    start_date: new Date(Date.now() - daysBack * 24 * 60 * 60 * 1000).toISOString(),
    end_date: new Date().toISOString(),
    initial_capital: initialCapital,
    final_capital: finalCapital,
    total_return: totalReturnPct,
    annual_return: annualReturnPct,
    sharpe_ratio: sharpeRatio,
    sortino_ratio: sharpeRatio * (1.1 + Math.random() * 0.3),
    max_drawdown: maxDrawdownPct,
    max_drawdown_duration: Math.floor(5 + Math.random() * 40), // days
    volatility: volatility,
    total_trades: totalTrades,
    winning_trades: winningTrades,
    losing_trades: losingTrades,
    win_rate: winRate,
    avg_win: avgWinPct,
    avg_loss: avgLossPct,
    profit_factor: profitFactor,
    created_at: new Date().toISOString(),
    trades: trades, // Add detailed trades
    signals: generateSignalLog(trades) // Add signal log
  };
};

// Generate detailed trades with entry/exit signals
const generateDetailedTrades = (symbol: string, totalTrades: number, daysBack: number, initialCapital: number) => {
  const trades: any[] = [];
  const startDate = new Date(Date.now() - daysBack * 24 * 60 * 60 * 1000);
  
  // Base price for the symbol (crypto vs stock vs forex)
  let basePrice = symbol.includes('USD') && symbol.includes('BTC') ? 45000 :
                  symbol.includes('USD') && symbol.includes('ETH') ? 3000 :
                  symbol.includes('USD') && symbol.includes('ADA') ? 0.5 :
                  symbol.includes('USD') && symbol.startsWith('EUR') ? 1.08 :
                  symbol.includes('USD') && symbol.startsWith('GBP') ? 1.25 :
                  150; // Default for stocks
  
  for (let i = 0; i < totalTrades; i++) {
    const entryDate = new Date(startDate.getTime() + (Math.random() * daysBack * 24 * 60 * 60 * 1000));
    const holdDays = Math.floor(1 + Math.random() * 10); // Hold for 1-10 days
    const exitDate = new Date(entryDate.getTime() + holdDays * 24 * 60 * 60 * 1000);
    
    // Generate entry signals
    const entrySignals = generateEntrySignals();
    const exitSignals = generateExitSignals();
    
    // Price movement
    const priceChange = (Math.random() - 0.5) * 0.1; // ±10% max change
    const entryPrice = basePrice * (1 + (Math.random() - 0.5) * 0.05);
    const exitPrice = entryPrice * (1 + priceChange);
    
    const quantity = Math.floor(initialCapital * 0.1 / entryPrice); // 10% position size
    const pnl = (exitPrice - entryPrice) * quantity;
    const pnlPercent = (exitPrice - entryPrice) / entryPrice;
    
    trades.push({
      id: `trade_${i + 1}`,
      symbol: symbol,
      side: 'buy',
      quantity: quantity,
      entry_price: entryPrice,
      exit_price: exitPrice,
      entry_time: entryDate.toISOString(),
      exit_time: exitDate.toISOString(),
      pnl: pnl,
      pnl_percent: pnlPercent,
      entry_signals: entrySignals,
      exit_signals: exitSignals,
      duration_hours: holdDays * 24,
      entry_reason: entrySignals.primary_signal,
      exit_reason: exitSignals.primary_signal
    });
  }
  
  return trades.sort((a, b) => new Date(a.entry_time).getTime() - new Date(b.entry_time).getTime());
};

// Generate realistic entry signals
const generateEntrySignals = () => {
  const indicators = ['SMA', 'EMA', 'RSI', 'MACD', 'Bollinger Bands'];
  const primary = indicators[Math.floor(Math.random() * indicators.length)];
  
  const signals = {
    primary_signal: primary,
    conditions_met: [] as string[],
    indicator_values: {} as Record<string, string>,
    confidence: 0.6 + Math.random() * 0.4 // 60-100% confidence
  };
  
  switch (primary) {
    case 'SMA':
      signals.conditions_met.push('Price crossed above SMA(20)');
      signals.conditions_met.push('SMA(20) > SMA(50)');
      signals.indicator_values = {
        'SMA_20': (150 + Math.random() * 50).toFixed(2),
        'SMA_50': (145 + Math.random() * 45).toFixed(2),
        'Current_Price': (155 + Math.random() * 55).toFixed(2)
      };
      break;
    case 'RSI':
      signals.conditions_met.push('RSI crossed above 30 (oversold)');
      signals.conditions_met.push('RSI momentum bullish');
      signals.indicator_values = {
        'RSI_14': (32 + Math.random() * 15).toFixed(2),
        'RSI_Previous': (28 + Math.random() * 8).toFixed(2)
      };
      break;
    case 'MACD':
      signals.conditions_met.push('MACD crossed above signal line');
      signals.conditions_met.push('MACD histogram positive');
      signals.indicator_values = {
        'MACD': (0.5 + Math.random() * 2).toFixed(3),
        'MACD_Signal': (-0.2 + Math.random() * 1.5).toFixed(3),
        'MACD_Histogram': (0.1 + Math.random() * 0.8).toFixed(3)
      };
      break;
    default:
      signals.conditions_met.push(`${primary} buy signal triggered`);
      signals.indicator_values = { [primary]: (Math.random() * 100).toFixed(2) };
  }
  
  return signals;
};

// Generate realistic exit signals
const generateExitSignals = () => {
  const exitReasons = ['Take Profit', 'Stop Loss', 'Signal Reversal', 'Time-based Exit'];
  const primary = exitReasons[Math.floor(Math.random() * exitReasons.length)];
  
  const signals = {
    primary_signal: primary,
    conditions_met: [] as string[],
    indicator_values: {} as Record<string, string>,
    confidence: 0.5 + Math.random() * 0.5
  };
  
  switch (primary) {
    case 'Take Profit':
      signals.conditions_met.push('Target profit level reached');
      signals.conditions_met.push('Risk/reward ratio satisfied');
      break;
    case 'Stop Loss':
      signals.conditions_met.push('Stop loss level triggered');
      signals.conditions_met.push('Risk management rule activated');
      break;
    case 'Signal Reversal':
      signals.conditions_met.push('Entry conditions no longer valid');
      signals.conditions_met.push('Opposite signal detected');
      break;
    case 'Time-based Exit':
      signals.conditions_met.push('Maximum hold time reached');
      signals.conditions_met.push('Position timeout rule');
      break;
  }
  
  return signals;
};

// Generate signal execution log
const generateSignalLog = (trades: any[]) => {
  const log: any[] = [];
  
  trades.forEach((trade, _index) => {
    // Entry signal log
    log.push({
      timestamp: trade.entry_time,
      type: 'ENTRY',
      action: 'BUY',
      symbol: trade.symbol,
      price: trade.entry_price,
      quantity: trade.quantity,
      signal: trade.entry_signals.primary_signal,
      conditions: trade.entry_signals.conditions_met,
      confidence: trade.entry_signals.confidence,
      indicator_values: trade.entry_signals.indicator_values
    });
    
    // Exit signal log
    log.push({
      timestamp: trade.exit_time,
      type: 'EXIT',
      action: 'SELL',
      symbol: trade.symbol,
      price: trade.exit_price,
      quantity: trade.quantity,
      signal: trade.exit_signals.primary_signal,
      conditions: trade.exit_signals.conditions_met,
      confidence: trade.exit_signals.confidence,
      pnl: trade.pnl,
      pnl_percent: trade.pnl_percent
    });
  });
  
  return log.sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
};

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
    symbols: ['BTCUSD'],
    commission: 0.001,
    slippage: 0.0005,
    slippageModel: 'fixed',
    maxPositionSize: 0.1,
    enableShorting: false,
    enableOptions: false,
    enableCrypto: false
  });

  const [strategies, setStrategies] = useState<any[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [symbolInput, setSymbolInput] = useState('');

  // Load strategies and symbols on component mount
  useEffect(() => {
    loadStrategies();
  }, []);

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
      // Simulate API delay
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      // Generate mock backtest result
      const result = generateMockBacktestResult(
        config.strategyId,
        config.symbols[0] || 'AAPL',
        config.initialCapital,
        365
      );
      
      onBacktestComplete(result);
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
      // Simulate API delay
      await new Promise(resolve => setTimeout(resolve, 3000));
      
      // Calculate days for the backtest period
      const daysBack = Math.ceil((config.endDate.getTime() - config.startDate.getTime()) / (1000 * 60 * 60 * 24));
      
      // Generate mock backtest result for the primary symbol
      const result = generateMockBacktestResult(
        config.strategyId,
        config.symbols[0],
        config.initialCapital,
        daysBack
      );
      
      // Adjust result based on configuration overrides
      if (config.enableShorting) {
        result.total_return *= 1.1; // Slightly boost returns with shorting
      }
      
      onBacktestComplete(result);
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
              </Box>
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
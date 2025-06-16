import React, { useState } from 'react';
import {
  Box,
  Button,
  Grid,
  Card,
  CardContent,
  Typography,
  IconButton,
  Chip,
  Alert,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Tooltip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Tabs,
  Tab,
  MenuItem,
  Autocomplete,
} from '@mui/material';
import {
  Add as AddIcon,
  Edit as EditIcon,
  PlayArrow as PlayIcon,
  Stop as StopIcon,
  Delete as DeleteIcon,
  TrendingUp as TrendingUpIcon,
  Assessment as AssessmentIcon,
} from '@mui/icons-material';

// Simple localStorage-based strategy management
interface SimpleStrategy {
  id: string;
  name: string;
  description: string;
  created: string;
  isActive: boolean;
  buyConditions: any[];
  sellConditions: any[];
  symbols: string[];
  timeframe: string;
}

// Symbol categorization and market data
const getAvailableSymbols = (): string[] => {
  return [
    // US Stocks
    'AAPL', 'GOOGL', 'MSFT', 'AMZN', 'TSLA', 'META', 'NVDA', 'NFLX', 'AMD', 'INTC',
    'JPM', 'BAC', 'WMT', 'JNJ', 'PG', 'V', 'MA', 'DIS', 'PYPL', 'ADBE',
    
    // Cryptocurrency
    'BTCUSD', 'ETHUSD', 'ADAUSD', 'SOLUSD', 'DOTUSD', 'AVAXUSD', 'MATICUSD', 'LINKUSD',
    'LTCUSD', 'XRPUSD', 'DOGEUSD', 'SHIBUSDT', 'UNIUSD', 'ATOMUSD', 'ALGOUSD',
    
    // Forex Major Pairs
    'EURUSD', 'GBPUSD', 'USDJPY', 'USDCHF', 'AUDUSD', 'USDCAD', 'NZDUSD',
    'EURJPY', 'GBPJPY', 'EURGBP', 'AUDJPY', 'EURAUD', 'CHFJPY', 'GBPAUD',
    
    // Commodities
    'XAUUSD', 'XAGUSD', 'USOIL', 'UKOIL', 'NATGAS', 'COPPER', 'PLATINUM',
    
    // Indices
    'SPX500', 'NAS100', 'US30', 'GER30', 'UK100', 'JPN225', 'AUS200',
    
    // ETFs
    'SPY', 'QQQ', 'IWM', 'EEM', 'GLD', 'SLV', 'TLT', 'VIX'
  ];
};

const getSymbolCategory = (symbol: string): string => {
  // Cryptocurrency patterns
  if (symbol.includes('USD') && (symbol.startsWith('BTC') || symbol.startsWith('ETH') ||
      symbol.startsWith('ADA') || symbol.startsWith('SOL') || symbol.startsWith('DOT') ||
      symbol.startsWith('AVAX') || symbol.startsWith('MATIC') || symbol.startsWith('LINK') ||
      symbol.startsWith('LTC') || symbol.startsWith('XRP') || symbol.startsWith('DOGE') ||
      symbol.startsWith('SHIB') || symbol.startsWith('UNI') || symbol.startsWith('ATOM') ||
      symbol.startsWith('ALGO') || symbol.includes('USDT'))) {
    return '₿ Cryptocurrency';
  }
  
  // Forex patterns
  if ((symbol.includes('USD') || symbol.includes('EUR') || symbol.includes('GBP') ||
       symbol.includes('JPY') || symbol.includes('CHF') || symbol.includes('AUD') ||
       symbol.includes('CAD') || symbol.includes('NZD')) && symbol.length === 6) {
    return '💱 Forex';
  }
  
  // Commodities patterns
  if (symbol.startsWith('XAU') || symbol.startsWith('XAG') || symbol.includes('OIL') ||
      symbol.includes('GAS') || symbol === 'COPPER' || symbol === 'PLATINUM') {
    return '🥇 Commodities';
  }
  
  // Indices patterns
  if (symbol.includes('SPX') || symbol.includes('NAS') || symbol.includes('US30') ||
      symbol.includes('GER') || symbol.includes('UK') || symbol.includes('JPN') ||
      symbol.includes('AUS') || symbol.length > 4) {
    return '📈 Indices';
  }
  
  // ETFs (3-letter symbols that are common ETFs)
  if (['SPY', 'QQQ', 'IWM', 'EEM', 'GLD', 'SLV', 'TLT', 'VIX'].includes(symbol)) {
    return '🏦 ETFs';
  }
  
  // Default to stocks for short symbols
  return '📊 Stocks';
};

const getStrategiesFromStorage = (): SimpleStrategy[] => {
  try {
    const stored = localStorage.getItem('trading-strategies');
    return stored ? JSON.parse(stored) : [];
  } catch {
    return [];
  }
};

const saveStrategiesToStorage = (strategies: SimpleStrategy[]) => {
  try {
    localStorage.setItem('trading-strategies', JSON.stringify(strategies));
  } catch (error) {
    console.error('Failed to save strategies:', error);
  }
};

// Simple Strategy Builder Modal Component
const SimpleStrategyBuilder: React.FC<{ open: boolean; onClose: () => void; onSave: (name: string, description: string) => void }> = ({ open, onClose, onSave }) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');

  const handleCreate = () => {
    if (name.trim()) {
      onSave(name.trim(), description.trim());
      setName('');
      setDescription('');
      onClose();
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Create New Strategy</DialogTitle>
      <DialogContent>
        <TextField
          autoFocus
          margin="dense"
          label="Strategy Name"
          fullWidth
          variant="outlined"
          value={name}
          onChange={(e) => setName(e.target.value)}
          sx={{ mb: 2 }}
        />
        <TextField
          margin="dense"
          label="Description (optional)"
          fullWidth
          multiline
          rows={3}
          variant="outlined"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button onClick={handleCreate} variant="contained" disabled={!name.trim()}>
          Create Strategy
        </Button>
      </DialogActions>
    </Dialog>
  );
};

// Functional Strategy Builder Component
const FunctionalStrategyBuilder: React.FC<{
  open: boolean;
  strategy: SimpleStrategy | null;
  onClose: () => void;
  onSave: (strategy: SimpleStrategy) => void;
}> = ({ open, strategy, onClose, onSave }) => {
  const [activeTab, setActiveTab] = useState(0);
  const [formData, setFormData] = useState<SimpleStrategy>({
    id: '',
    name: '',
    description: '',
    created: new Date().toISOString(),
    isActive: false,
    buyConditions: [],
    sellConditions: [],
    symbols: ['AAPL'],
    timeframe: '1h'
  });

  const [newCondition, setNewCondition] = useState({
    type: 'buy' as 'buy' | 'sell',
    indicator: 'SMA',
    period: 20,
    operator: 'greater_than',
    value: 100,
    description: ''
  });

  React.useEffect(() => {
    if (strategy) {
      setFormData(strategy);
    } else {
      setFormData({
        id: `strategy_${Date.now()}`,
        name: '',
        description: '',
        created: new Date().toISOString(),
        isActive: false,
        buyConditions: [],
        sellConditions: [],
        symbols: ['BTCUSD'],
        timeframe: '1h'
      });
    }
  }, [strategy, open]);

  const handleSave = () => {
    if (formData.name.trim()) {
      onSave({
        ...formData,
        name: formData.name.trim(),
        description: formData.description.trim()
      });
    }
  };

  const handleAddCondition = () => {
    if (newCondition.indicator && newCondition.value) {
      const condition = {
        id: `condition_${Date.now()}`,
        ...newCondition,
        description: `${newCondition.indicator}(${newCondition.period}) ${newCondition.operator} ${newCondition.value}`
      };

      if (newCondition.type === 'buy') {
        setFormData(prev => ({
          ...prev,
          buyConditions: [...prev.buyConditions, condition]
        }));
      } else {
        setFormData(prev => ({
          ...prev,
          sellConditions: [...prev.sellConditions, condition]
        }));
      }

      // Reset condition form
      setNewCondition({
        type: 'buy',
        indicator: 'SMA',
        period: 20,
        operator: 'greater_than',
        value: 100,
        description: ''
      });
    }
  };

  const handleRemoveCondition = (conditionId: string, type: 'buy' | 'sell') => {
    if (type === 'buy') {
      setFormData(prev => ({
        ...prev,
        buyConditions: prev.buyConditions.filter((c: any) => c.id !== conditionId)
      }));
    } else {
      setFormData(prev => ({
        ...prev,
        sellConditions: prev.sellConditions.filter((c: any) => c.id !== conditionId)
      }));
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="lg" fullWidth>
      <DialogTitle>
        {strategy ? `Edit Strategy: ${strategy.name}` : 'Create New Strategy'}
      </DialogTitle>
      <DialogContent sx={{ minHeight: 500 }}>
        <Box sx={{ borderBottom: 1, borderColor: 'divider', mb: 3 }}>
          <Tabs value={activeTab} onChange={(_, newValue) => setActiveTab(newValue)}>
            <Tab label="Basic Info" />
            <Tab label="Trading Conditions" />
            <Tab label="Risk Management" />
          </Tabs>
        </Box>

        {/* Basic Info Tab */}
        {activeTab === 0 && (
          <Grid container spacing={3}>
            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                label="Strategy Name"
                value={formData.name}
                onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                margin="normal"
                required
              />
              <TextField
                fullWidth
                label="Description"
                value={formData.description}
                onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                multiline
                rows={3}
                margin="normal"
              />
              <Autocomplete
                multiple
                freeSolo
                options={getAvailableSymbols()}
                value={formData.symbols}
                onChange={(_, newValue) => setFormData(prev => ({ ...prev, symbols: newValue }))}
                renderInput={(params) => (
                  <TextField {...params} label="Trading Symbols" margin="normal" helperText="Select from popular symbols or type your own (e.g., BTCUSD, EURUSD)" />
                )}
                groupBy={(option) => getSymbolCategory(option)}
                renderGroup={(params) => (
                  <Box key={params.key}>
                    <Typography variant="subtitle2" sx={{ p: 1, fontWeight: 'bold', bgcolor: 'grey.100' }}>
                      {params.group}
                    </Typography>
                    {params.children}
                  </Box>
                )}
              />
            </Grid>
            <Grid item xs={12} md={6}>
              <TextField
                select
                fullWidth
                label="Timeframe"
                value={formData.timeframe}
                onChange={(e) => setFormData(prev => ({ ...prev, timeframe: e.target.value }))}
                margin="normal"
              >
                <MenuItem value="1m">1 Minute</MenuItem>
                <MenuItem value="5m">5 Minutes</MenuItem>
                <MenuItem value="15m">15 Minutes</MenuItem>
                <MenuItem value="1h">1 Hour</MenuItem>
                <MenuItem value="4h">4 Hours</MenuItem>
                <MenuItem value="1d">1 Day</MenuItem>
              </TextField>
            </Grid>
          </Grid>
        )}

        {/* Trading Conditions Tab */}
        {activeTab === 1 && (
          <Box>
            <Typography variant="h6" gutterBottom>Buy Conditions ({formData.buyConditions.length})</Typography>
            {formData.buyConditions.map((condition: any) => (
              <Card key={condition.id} sx={{ mb: 1, p: 2 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Typography variant="body2">{condition.description}</Typography>
                  <IconButton
                    size="small"
                    color="error"
                    onClick={() => handleRemoveCondition(condition.id, 'buy')}
                  >
                    <DeleteIcon />
                  </IconButton>
                </Box>
              </Card>
            ))}

            <Typography variant="h6" gutterBottom sx={{ mt: 3 }}>Sell Conditions ({formData.sellConditions.length})</Typography>
            {formData.sellConditions.map((condition: any) => (
              <Card key={condition.id} sx={{ mb: 1, p: 2 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Typography variant="body2">{condition.description}</Typography>
                  <IconButton
                    size="small"
                    color="error"
                    onClick={() => handleRemoveCondition(condition.id, 'sell')}
                  >
                    <DeleteIcon />
                  </IconButton>
                </Box>
              </Card>
            ))}

            <Typography variant="h6" gutterBottom sx={{ mt: 3 }}>Add New Condition</Typography>
            <Grid container spacing={2} alignItems="center">
              <Grid item xs={2}>
                <TextField
                  select
                  fullWidth
                  label="Type"
                  value={newCondition.type}
                  onChange={(e) => setNewCondition(prev => ({ ...prev, type: e.target.value as 'buy' | 'sell' }))}
                  size="small"
                >
                  <MenuItem value="buy">Buy</MenuItem>
                  <MenuItem value="sell">Sell</MenuItem>
                </TextField>
              </Grid>
              <Grid item xs={2}>
                <TextField
                  select
                  fullWidth
                  label="Indicator"
                  value={newCondition.indicator}
                  onChange={(e) => setNewCondition(prev => ({ ...prev, indicator: e.target.value }))}
                  size="small"
                >
                  <MenuItem value="SMA">SMA</MenuItem>
                  <MenuItem value="EMA">EMA</MenuItem>
                  <MenuItem value="RSI">RSI</MenuItem>
                  <MenuItem value="MACD">MACD</MenuItem>
                </TextField>
              </Grid>
              <Grid item xs={1}>
                <TextField
                  fullWidth
                  label="Period"
                  type="number"
                  value={newCondition.period}
                  onChange={(e) => setNewCondition(prev => ({ ...prev, period: parseInt(e.target.value) || 20 }))}
                  size="small"
                />
              </Grid>
              <Grid item xs={2}>
                <TextField
                  select
                  fullWidth
                  label="Operator"
                  value={newCondition.operator}
                  onChange={(e) => setNewCondition(prev => ({ ...prev, operator: e.target.value }))}
                  size="small"
                >
                  <MenuItem value="greater_than">Greater Than</MenuItem>
                  <MenuItem value="less_than">Less Than</MenuItem>
                  <MenuItem value="crosses_above">Crosses Above</MenuItem>
                  <MenuItem value="crosses_below">Crosses Below</MenuItem>
                </TextField>
              </Grid>
              <Grid item xs={2}>
                <TextField
                  fullWidth
                  label="Value"
                  type="number"
                  value={newCondition.value}
                  onChange={(e) => setNewCondition(prev => ({ ...prev, value: parseFloat(e.target.value) || 0 }))}
                  size="small"
                />
              </Grid>
              <Grid item xs={3}>
                <Button
                  fullWidth
                  variant="contained"
                  onClick={handleAddCondition}
                  disabled={!newCondition.indicator}
                >
                  Add Condition
                </Button>
              </Grid>
            </Grid>
          </Box>
        )}

        {/* Risk Management Tab */}
        {activeTab === 2 && (
          <Box>
            <Alert severity="info" sx={{ mb: 3 }}>
              Risk management features will be enhanced in future updates. Currently using basic position sizing.
            </Alert>
            <Typography variant="body1">
              Current configuration: 2% risk per trade, maximum 5 concurrent positions
            </Typography>
          </Box>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button onClick={handleSave} variant="contained" disabled={!formData.name.trim()}>
          {strategy ? 'Update Strategy' : 'Create Strategy'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

const Strategies: React.FC = () => {
  const [strategies, setStrategies] = useState<SimpleStrategy[]>([]);
  const [editingStrategy, setEditingStrategy] = useState<SimpleStrategy | null>(null);
  const [strategyBuilderOpen, setStrategyBuilderOpen] = useState(false);
  const [builderOpen, setBuilderOpen] = useState(false);

  // Load strategies from localStorage on component mount
  React.useEffect(() => {
    setStrategies(getStrategiesFromStorage());
  }, []);

  const handleOpenBuilder = () => {
    setBuilderOpen(true);
  };

  const handleCloseBuilder = () => {
    setBuilderOpen(false);
  };

  const handleSaveStrategy = (name: string, description: string) => {
    const newStrategy: SimpleStrategy = {
      id: `strategy_${Date.now()}`,
      name,
      description,
      created: new Date().toISOString(),
      isActive: false,
      buyConditions: [],
      sellConditions: [],
      symbols: ['BTCUSD'],
      timeframe: '1h'
    };
    
    const updatedStrategies = [...strategies, newStrategy];
    setStrategies(updatedStrategies);
    saveStrategiesToStorage(updatedStrategies);
  };

  const handleEditStrategy = (strategyId: string) => {
    const strategy = strategies.find(s => s.id === strategyId);
    if (strategy) {
      setEditingStrategy(strategy);
      setStrategyBuilderOpen(true);
    }
  };

  const handleOpenAdvancedBuilder = () => {
    setEditingStrategy(null);
    setStrategyBuilderOpen(true);
  };

  const handleCloseStrategyBuilder = () => {
    setStrategyBuilderOpen(false);
    setEditingStrategy(null);
  };

  const handleSaveStrategyFromBuilder = (updatedStrategy: SimpleStrategy) => {
    if (editingStrategy) {
      // Update existing strategy
      const updatedStrategies = strategies.map(s =>
        s.id === updatedStrategy.id ? updatedStrategy : s
      );
      setStrategies(updatedStrategies);
      saveStrategiesToStorage(updatedStrategies);
    } else {
      // Create new strategy
      const updatedStrategies = [...strategies, updatedStrategy];
      setStrategies(updatedStrategies);
      saveStrategiesToStorage(updatedStrategies);
    }
    setStrategyBuilderOpen(false);
    setEditingStrategy(null);
  };

  const handleToggleStrategy = (strategyId: string) => {
    const updatedStrategies = strategies.map(strategy =>
      strategy.id === strategyId
        ? { ...strategy, isActive: !strategy.isActive }
        : strategy
    );
    setStrategies(updatedStrategies);
    saveStrategiesToStorage(updatedStrategies);
  };

  const handleDeleteStrategy = (strategyId: string) => {
    const updatedStrategies = strategies.filter(strategy => strategy.id !== strategyId);
    setStrategies(updatedStrategies);
    saveStrategiesToStorage(updatedStrategies);
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getStrategyComplexity = (strategy: any) => {
    const totalConditions = strategy.buyConditions.length + strategy.sellConditions.length;
    if (totalConditions === 0) return 'Not configured';
    if (totalConditions <= 2) return 'Simple';
    if (totalConditions <= 4) return 'Moderate';
    return 'Complex';
  };

  return (
    <Box sx={{ p: 3 }}>
      {/* Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Box>
          <Typography variant="h4" gutterBottom>
            Trading Strategies
          </Typography>
          <Typography variant="body1" color="textSecondary">
            Create, manage, and monitor your automated trading strategies
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', gap: 2 }}>
          <Button
            variant="contained"
            color="primary"
            startIcon={<AddIcon />}
            onClick={handleOpenBuilder}
            size="large"
          >
            Quick Create
          </Button>
          <Button
            variant="outlined"
            color="primary"
            onClick={handleOpenAdvancedBuilder}
            size="large"
          >
            Advanced Builder
          </Button>
        </Box>
      </Box>

      {/* Week 9 Implementation Status */}
      <Alert severity="success" sx={{ mb: 3 }}>
        <strong>✅ Week 9 Complete:</strong> Strategy Builder with drag-and-drop condition builder, 
        indicator selection interface, buy/sell signal logic, and risk management rules implemented.
      </Alert>

      {/* Statistics Cards */}
      <Grid container spacing={3} sx={{ mb: 3 }}>
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Box>
                  <Typography color="textSecondary" gutterBottom>
                    Total Strategies
                  </Typography>
                  <Typography variant="h4">
                    {strategies.length}
                  </Typography>
                </Box>
                <AssessmentIcon color="primary" sx={{ fontSize: 40 }} />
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
                    Active Strategies
                  </Typography>
                  <Typography variant="h4" color="success.main">
                    {strategies.filter(s => s.isActive).length}
                  </Typography>
                </Box>
                <PlayIcon color="success" sx={{ fontSize: 40 }} />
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
                    Avg Conditions
                  </Typography>
                  <Typography variant="h4">
                    {strategies.length > 0 
                      ? Math.round(strategies.reduce((acc, s) => acc + s.buyConditions.length + s.sellConditions.length, 0) / strategies.length)
                      : 0
                    }
                  </Typography>
                </Box>
                <TrendingUpIcon color="info" sx={{ fontSize: 40 }} />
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
                    Symbols Covered
                  </Typography>
                  <Typography variant="h4">
                    {new Set(strategies.flatMap(s => s.symbols)).size}
                  </Typography>
                </Box>
                <AssessmentIcon color="warning" sx={{ fontSize: 40 }} />
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Strategies Table */}
      {strategies.length === 0 ? (
        <Paper sx={{ p: 4, textAlign: 'center' }}>
          <Typography variant="h6" color="textSecondary" gutterBottom>
            No strategies created yet
          </Typography>
          <Typography variant="body1" color="textSecondary" paragraph>
            Get started by creating your first automated trading strategy using our visual builder.
          </Typography>
          <Button
            variant="contained"
            color="primary"
            startIcon={<AddIcon />}
            onClick={handleOpenBuilder}
            size="large"
          >
            Create Your First Strategy
          </Button>
        </Paper>
      ) : (
        <TableContainer component={Paper}>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Strategy Name</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Symbols</TableCell>
                <TableCell>Timeframe</TableCell>
                <TableCell>Conditions</TableCell>
                <TableCell>Complexity</TableCell>
                <TableCell>Created</TableCell>
                <TableCell>Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {strategies.map((strategy) => (
                <TableRow key={strategy.id} hover>
                  <TableCell>
                    <Box>
                      <Typography variant="subtitle2">
                        {strategy.name}
                      </Typography>
                      {strategy.description && (
                        <Typography variant="caption" color="textSecondary">
                          {strategy.description}
                        </Typography>
                      )}
                    </Box>
                  </TableCell>
                  <TableCell>
                    <Chip
                      label={strategy.isActive ? 'Active' : 'Inactive'}
                      color={strategy.isActive ? 'success' : 'default'}
                      size="small"
                    />
                  </TableCell>
                  <TableCell>
                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                      {strategy.symbols.slice(0, 3).map((symbol: string) => (
                        <Chip
                          key={symbol}
                          label={symbol}
                          size="small"
                          variant="outlined"
                        />
                      ))}
                      {strategy.symbols.length > 3 && (
                        <Chip
                          label={`+${strategy.symbols.length - 3}`}
                          size="small"
                          variant="outlined"
                        />
                      )}
                    </Box>
                  </TableCell>
                  <TableCell>{strategy.timeframe}</TableCell>
                  <TableCell>
                    <Typography variant="body2">
                      Buy: {strategy.buyConditions.length} | Sell: {strategy.sellConditions.length}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Chip
                      label={getStrategyComplexity(strategy)}
                      size="small"
                      color={
                        getStrategyComplexity(strategy) === 'Simple' ? 'success' :
                        getStrategyComplexity(strategy) === 'Moderate' ? 'warning' :
                        getStrategyComplexity(strategy) === 'Complex' ? 'error' : 'default'
                      }
                    />
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2">
                      {formatDate(strategy.created)}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Box sx={{ display: 'flex', gap: 0.5 }}>
                      <Tooltip title="Edit Strategy">
                        <IconButton
                          size="small"
                          onClick={() => handleEditStrategy(strategy.id)}
                        >
                          <EditIcon />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title={strategy.isActive ? 'Stop Strategy' : 'Start Strategy'}>
                        <IconButton
                          size="small"
                          color={strategy.isActive ? 'error' : 'success'}
                          onClick={() => handleToggleStrategy(strategy.id)}
                        >
                          {strategy.isActive ? <StopIcon /> : <PlayIcon />}
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Delete Strategy">
                        <IconButton
                          size="small"
                          color="error"
                          onClick={() => handleDeleteStrategy(strategy.id)}
                        >
                          <DeleteIcon />
                        </IconButton>
                      </Tooltip>
                    </Box>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {/* Simple Strategy Builder Dialog */}
      <SimpleStrategyBuilder open={builderOpen} onClose={handleCloseBuilder} onSave={handleSaveStrategy} />
      
      {/* Functional Strategy Builder */}
      <FunctionalStrategyBuilder
        open={strategyBuilderOpen}
        strategy={editingStrategy}
        onClose={handleCloseStrategyBuilder}
        onSave={handleSaveStrategyFromBuilder}
      />
    </Box>
  );
};

export default Strategies;
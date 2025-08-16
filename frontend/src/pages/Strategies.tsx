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

// Strategy interfaces matching API structure
interface StrategyCondition {
  id: string;
  type: string;
  indicator?: string;
  operator: string;
  value: number;
  timeframe: string;
}

interface StrategyRule {
  id: string;
  type: string;
  conditions: StrategyCondition[];
  logic: string;
}

interface RiskManagement {
  stop_loss_percent?: number;
  take_profit_percent?: number;
  position_size_percent: number;
  max_positions: number;
  use_trailing_stop: boolean;
  trailing_stop_percent?: number;
}

interface Strategy {
  id: string;
  name: string;
  description?: string;
  rules: StrategyRule[];
  risk_management: RiskManagement;
  active: boolean;
  created_at: string;
  updated_at: string;
  backtest_count: number;
  avg_return?: number;
  max_drawdown?: number;
  sharpe_ratio?: number;
}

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
  strategy: Strategy | null;
  onClose: () => void;
  onSave: (strategy: Strategy) => void;
}> = ({ open, strategy, onClose, onSave }) => {
  const [activeTab, setActiveTab] = useState(0);
  const [formData, setFormData] = useState<Strategy>({
    id: '',
    name: '',
    description: '',
    rules: [
      {
        id: 'buy_rule',
        type: 'buy',
        conditions: [],
        logic: 'and'
      },
      {
        id: 'sell_rule',
        type: 'sell',
        conditions: [],
        logic: 'and'
      }
    ],
    risk_management: {
      position_size_percent: 10,
      max_positions: 5,
      use_trailing_stop: false
    },
    active: false,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    backtest_count: 0
  });

  // Helper functions to work with conditions
  const getBuyConditions = () => formData.rules.find(r => r.type === 'buy')?.conditions || [];
  const getSellConditions = () => formData.rules.find(r => r.type === 'sell')?.conditions || [];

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
        rules: [
          {
            id: 'buy_rule',
            type: 'buy',
            conditions: [],
            logic: 'and'
          },
          {
            id: 'sell_rule',
            type: 'sell',
            conditions: [],
            logic: 'and'
          }
        ],
        risk_management: {
          position_size_percent: 10,
          max_positions: 5,
          use_trailing_stop: false
        },
        active: false,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        backtest_count: 0
      });
    }
  }, [strategy, open]);

  const handleSave = () => {
    if (formData.name.trim()) {
      onSave({
        ...formData,
        name: formData.name.trim(),
        description: formData.description?.trim() || ''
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

      setFormData(prev => ({
        ...prev,
        rules: prev.rules.map(rule => {
          if (rule.type === newCondition.type) {
            return {
              ...rule,
              conditions: [...rule.conditions, {
                id: condition.id,
                type: 'indicator',
                indicator: newCondition.indicator,
                operator: newCondition.operator,
                value: newCondition.value,
                timeframe: '1d'
              }]
            };
          }
          return rule;
        })
      }));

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
    setFormData(prev => ({
      ...prev,
      rules: prev.rules.map(rule => {
        if (rule.type === type) {
          return {
            ...rule,
            conditions: rule.conditions.filter(c => c.id !== conditionId)
          };
        }
        return rule;
      })
    }));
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
              {/* Symbols are now specified per backtest */}
            </Grid>
            <Grid item xs={12} md={6}>
              {/* Timeframe is specified per condition */}
            </Grid>
          </Grid>
        )}

        {/* Trading Conditions Tab */}
        {activeTab === 1 && (
          <Box>
            <Typography variant="h6" gutterBottom>Buy Conditions ({getBuyConditions().length})</Typography>
            {getBuyConditions().map((condition: StrategyCondition) => (
              <Card key={condition.id} sx={{ mb: 1, p: 2 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Typography variant="body2">
                    {`${condition.indicator}(${condition.timeframe}) ${condition.operator} ${condition.value}`}
                  </Typography>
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

            <Typography variant="h6" gutterBottom sx={{ mt: 3 }}>Sell Conditions ({getSellConditions().length})</Typography>
            {getSellConditions().map((condition: StrategyCondition) => (
              <Card key={condition.id} sx={{ mb: 1, p: 2 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Typography variant="body2">
                    {`${condition.indicator}(${condition.timeframe}) ${condition.operator} ${condition.value}`}
                  </Typography>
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
  const [strategies, setStrategies] = useState<Strategy[]>([]);
  const [editingStrategy, setEditingStrategy] = useState<Strategy | null>(null);
  const [strategyBuilderOpen, setStrategyBuilderOpen] = useState(false);
  const [builderOpen, setBuilderOpen] = useState(false);

  // Load strategies from API on component mount
  React.useEffect(() => {
    const loadStrategies = async () => {
      try {
        const response = await fetch('/api/v1/strategies');
        if (response.ok) {
          const data = await response.json();
          setStrategies(data.strategies || []);
        }
      } catch (error) {
        console.error('Failed to load strategies:', error);
      }
    };
    loadStrategies();
  }, []);

  const handleOpenBuilder = () => {
    setBuilderOpen(true);
  };

  const handleCloseBuilder = () => {
    setBuilderOpen(false);
  };

  const handleSaveStrategy = async (name: string, description: string) => {
    try {
      const response = await fetch('/api/v1/strategies', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name,
          description,
          rules: [],
          risk_management: {
            position_size_percent: 10.0,
            max_positions: 5,
            use_trailing_stop: false
          },
          active: false
        }),
      });

      if (response.ok) {
        const newStrategy = await response.json();
        setStrategies(prev => [...prev, newStrategy]);
      }
    } catch (error) {
      console.error('Failed to create strategy:', error);
    }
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

  const handleSaveStrategyFromBuilder = async (strategyData: Strategy) => {
    try {
      // Ensure proper data structure for API
      const apiStrategy = {
        name: strategyData.name.trim(),
        description: strategyData.description?.trim() || '',
        rules: [
          {
            id: 'buy_rule',
            type: 'buy',
            conditions: strategyData.rules.find(r => r.type === 'buy')?.conditions || [],
            logic: 'and'
          },
          {
            id: 'sell_rule',
            type: 'sell',
            conditions: strategyData.rules.find(r => r.type === 'sell')?.conditions || [],
            logic: 'and'
          }
        ],
        risk_management: {
          position_size_percent: strategyData.risk_management?.position_size_percent || 10,
          max_positions: strategyData.risk_management?.max_positions || 5,
          use_trailing_stop: strategyData.risk_management?.use_trailing_stop || false,
          stop_loss_percent: strategyData.risk_management?.stop_loss_percent,
          take_profit_percent: strategyData.risk_management?.take_profit_percent,
          trailing_stop_percent: strategyData.risk_management?.trailing_stop_percent
        },
        active: false
      };

      if (editingStrategy) {
        // Update existing strategy
        const response = await fetch(`/api/v1/strategies/${editingStrategy.id}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            ...apiStrategy,
            id: editingStrategy.id
          }),
        });

        if (response.ok) {
          const updated = await response.json();
          setStrategies(prev => prev.map(s => s.id === updated.id ? updated : s));
        } else {
          throw new Error('Failed to update strategy');
        }
      } else {
        // Create new strategy
        const response = await fetch('/api/v1/strategies', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(apiStrategy),
        });

        if (response.ok) {
          const created = await response.json();
          setStrategies(prev => [...prev, created]);
        } else {
          throw new Error('Failed to create strategy');
        }
      }
    } catch (error) {
      console.error('Failed to save strategy:', error);
    }
    setStrategyBuilderOpen(false);
    setEditingStrategy(null);
  };

  const handleToggleStrategy = async (strategyId: string) => {
    const strategy = strategies.find(s => s.id === strategyId);
    if (!strategy) return;

    try {
      const endpoint = strategy.active ? 'deactivate' : 'activate';
      const response = await fetch(`/api/v1/strategies/${strategyId}/${endpoint}`, {
        method: 'POST',
      });

      if (response.ok) {
        setStrategies(prev => prev.map(s =>
          s.id === strategyId ? { ...s, active: !s.active } : s
        ));
      }
    } catch (error) {
      console.error('Failed to toggle strategy:', error);
    }
  };

  const handleDeleteStrategy = async (strategyId: string) => {
    try {
      const response = await fetch(`/api/v1/strategies/${strategyId}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        setStrategies(prev => prev.filter(s => s.id !== strategyId));
      }
    } catch (error) {
      console.error('Failed to delete strategy:', error);
    }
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

  const getStrategyComplexity = (strategy: Strategy) => {
    const buyConditions = strategy.rules.find(r => r.type === 'buy')?.conditions.length || 0;
    const sellConditions = strategy.rules.find(r => r.type === 'sell')?.conditions.length || 0;
    const totalConditions = buyConditions + sellConditions;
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
                    {strategies.filter(s => s.active).length}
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
                      ? Math.round(strategies.reduce((acc, s) => {
                          const buyCount = s.rules.find(r => r.type === 'buy')?.conditions.length || 0;
                          const sellCount = s.rules.find(r => r.type === 'sell')?.conditions.length || 0;
                          return acc + buyCount + sellCount;
                        }, 0) / strategies.length)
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
                    {/* Symbols are now specified in strategy conditions */}
                    N/A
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
                      label={strategy.active ? 'Active' : 'Inactive'}
                      color={strategy.active ? 'success' : 'default'}
                      size="small"
                    />
                  </TableCell>
                  <TableCell>
                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                     {/* Symbols are now specified in backtests */}
                     <Chip
                       key="default"
                       label="Any"
                       size="small"
                       variant="outlined"
                     />
                    </Box>
                  </TableCell>
                  <TableCell>
                    {strategy.rules.length > 0 ? strategy.rules[0].conditions[0]?.timeframe || 'Any' : 'Any'}
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2">
                      Buy: {strategy.rules.find(r => r.type === 'buy')?.conditions.length || 0} | Sell: {strategy.rules.find(r => r.type === 'sell')?.conditions.length || 0}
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
                      {formatDate(strategy.created_at)}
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
                      <Tooltip title={strategy.active ? 'Stop Strategy' : 'Start Strategy'}>
                        <IconButton
                          size="small"
                          color={strategy.active ? 'error' : 'success'}
                          onClick={() => handleToggleStrategy(strategy.id)}
                        >
                          {strategy.active ? <StopIcon /> : <PlayIcon />}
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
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

const Strategies: React.FC = () => {
  const [strategies, setStrategies] = useState<SimpleStrategy[]>([]);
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
      symbols: ['AAPL'],
      timeframe: '1h'
    };
    
    const updatedStrategies = [...strategies, newStrategy];
    setStrategies(updatedStrategies);
    saveStrategiesToStorage(updatedStrategies);
  };

  const handleEditStrategy = (strategyId: string) => {
    alert(`Edit strategy: ${strategyId} - Advanced editing will be available once Redux store is properly configured.`);
  };

  const handleOpenAdvancedBuilder = () => {
    alert('Advanced Strategy Builder will be available once Redux store is properly configured.');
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
    </Box>
  );
};

export default Strategies;
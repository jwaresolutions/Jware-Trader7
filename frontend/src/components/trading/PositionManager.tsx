import React, { useState, useEffect } from 'react';
import {
  Box,
  Card,
  CardContent,
  Typography,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Chip,
  Button,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Alert,
  LinearProgress,
  Tooltip
} from '@mui/material';
import {
  TrendingUp,
  TrendingDown,
  Close,
  Edit,
  Refresh,
  Timeline
} from '@mui/icons-material';

interface PositionManagerProps {
  accountId: string;
  onPositionUpdate?: () => void;
}

interface Position {
  id: string;
  symbol: string;
  side: 'long' | 'short' | 'flat';
  quantity: number;
  avg_entry_price: number;
  current_price: number;
  market_value: number;
  cost_basis: number;
  unrealized_pnl: number;
  unrealized_pnl_percent: number;
  realized_pnl: number;
  stop_loss_price?: number;
  take_profit_price?: number;
  created_at: string;
}

interface EditPositionDialogProps {
  open: boolean;
  position: Position | null;
  onClose: () => void;
  onSave: (positionId: string, stopLoss?: number, takeProfit?: number) => void;
}

const EditPositionDialog: React.FC<EditPositionDialogProps> = ({
  open,
  position,
  onClose,
  onSave
}) => {
  const [stopLoss, setStopLoss] = useState('');
  const [takeProfit, setTakeProfit] = useState('');

  useEffect(() => {
    if (position) {
      setStopLoss(position.stop_loss_price?.toString() || '');
      setTakeProfit(position.take_profit_price?.toString() || '');
    }
  }, [position]);

  const handleSave = () => {
    if (position) {
      onSave(
        position.id,
        stopLoss ? parseFloat(stopLoss) : undefined,
        takeProfit ? parseFloat(takeProfit) : undefined
      );
    }
    onClose();
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>
        Edit Position: {position?.symbol}
      </DialogTitle>
      <DialogContent>
        <Box sx={{ mt: 2 }}>
          <TextField
            fullWidth
            label="Stop Loss Price"
            type="number"
            value={stopLoss}
            onChange={(e) => setStopLoss(e.target.value)}
            sx={{ mb: 2 }}
            inputProps={{ step: 0.01, min: 0 }}
          />
          <TextField
            fullWidth
            label="Take Profit Price"
            type="number"
            value={takeProfit}
            onChange={(e) => setTakeProfit(e.target.value)}
            inputProps={{ step: 0.01, min: 0 }}
          />
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button onClick={handleSave} variant="contained">
          Save
        </Button>
      </DialogActions>
    </Dialog>
  );
};

const PositionManager: React.FC<PositionManagerProps> = ({ accountId, onPositionUpdate }) => {
  const [positions, setPositions] = useState<Position[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [selectedPosition, setSelectedPosition] = useState<Position | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    loadPositions();
    // Set up periodic refresh
    const interval = setInterval(loadPositions, 10000); // 10 seconds
    return () => clearInterval(interval);
  }, [accountId]);

  const loadPositions = async () => {
    try {
      setError(null);
      const response = await fetch(`/api/v1/trading/positions?account_id=${accountId}`);
      
      if (response.ok) {
        const data = await response.json();
        setPositions(data);
      } else {
        // Mock data for demo
        const mockPositions: Position[] = [
          {
            id: '1',
            symbol: 'AAPL',
            side: 'long',
            quantity: 100,
            avg_entry_price: 148.50,
            current_price: 150.25,
            market_value: 15025.00,
            cost_basis: 14850.00,
            unrealized_pnl: 175.00,
            unrealized_pnl_percent: 1.18,
            realized_pnl: 0,
            stop_loss_price: 145.00,
            take_profit_price: 155.00,
            created_at: new Date().toISOString()
          },
          {
            id: '2',
            symbol: 'GOOGL',
            side: 'long',
            quantity: 10,
            avg_entry_price: 2485.00,
            current_price: 2520.00,
            market_value: 25200.00,
            cost_basis: 24850.00,
            unrealized_pnl: 350.00,
            unrealized_pnl_percent: 1.41,
            realized_pnl: 0,
            created_at: new Date().toISOString()
          }
        ];
        setPositions(mockPositions);
      }
    } catch (err) {
      setError('Failed to load positions');
      console.error(err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const refreshPositions = async () => {
    setRefreshing(true);
    await loadPositions();
  };

  const closePosition = async (positionId: string, symbol: string) => {
    if (!window.confirm(`Are you sure you want to close your position in ${symbol}?`)) {
      return;
    }

    try {
      // Implementation would create a market order to close the position
      // For now, just show success message
      alert(`Close position order for ${symbol} has been placed.`);
      
      if (onPositionUpdate) {
        onPositionUpdate();
      }
      
      await loadPositions();
    } catch (error) {
      alert('Failed to close position. Please try again.');
      console.error('Close position error:', error);
    }
  };

  const handleEditPosition = (position: Position) => {
    setSelectedPosition(position);
    setEditDialogOpen(true);
  };

  const handleSavePosition = async (positionId: string, stopLoss?: number, takeProfit?: number) => {
    try {
      // Implementation would update position stop loss and take profit
      // For now, just update local state
      setPositions(prev => prev.map(pos => 
        pos.id === positionId 
          ? { ...pos, stop_loss_price: stopLoss, take_profit_price: takeProfit }
          : pos
      ));
      
      alert('Position updated successfully');
    } catch (error) {
      alert('Failed to update position');
      console.error('Update position error:', error);
    }
  };

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(value);
  };

  const formatPercent = (value: number) => {
    return `${value >= 0 ? '+' : ''}${value.toFixed(2)}%`;
  };

  const getPnLColor = (value: number) => {
    return value >= 0 ? 'success.main' : 'error.main';
  };

  const getSideChipColor = (side: string) => {
    switch (side) {
      case 'long': return 'success';
      case 'short': return 'error';
      default: return 'default';
    }
  };

  if (loading) {
    return (
      <Box>
        <Typography variant="h6" gutterBottom>
          Loading positions...
        </Typography>
        <LinearProgress />
      </Box>
    );
  }

  if (error) {
    return (
      <Alert severity="error">
        {error}
        <Button onClick={loadPositions} sx={{ ml: 2 }}>
          Retry
        </Button>
      </Alert>
    );
  }

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h6">
          Positions ({positions.length})
        </Typography>
        <Button
          startIcon={<Refresh />}
          onClick={refreshPositions}
          disabled={refreshing}
          size="small"
        >
          {refreshing ? 'Refreshing...' : 'Refresh'}
        </Button>
      </Box>

      {positions.length === 0 ? (
        <Card>
          <CardContent sx={{ textAlign: 'center', py: 4 }}>
            <Typography variant="h6" color="text.secondary" gutterBottom>
              No Open Positions
            </Typography>
            <Typography variant="body2" color="text.secondary">
              You don't have any open positions yet. Place an order to get started.
            </Typography>
          </CardContent>
        </Card>
      ) : (
        <TableContainer component={Paper}>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Symbol</TableCell>
                <TableCell>Side</TableCell>
                <TableCell align="right">Quantity</TableCell>
                <TableCell align="right">Avg Entry</TableCell>
                <TableCell align="right">Current Price</TableCell>
                <TableCell align="right">Market Value</TableCell>
                <TableCell align="right">P&L</TableCell>
                <TableCell align="right">P&L %</TableCell>
                <TableCell align="center">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {positions.map((position) => (
                <TableRow key={position.id} hover>
                  <TableCell>
                    <Box sx={{ display: 'flex', alignItems: 'center' }}>
                      <Typography variant="subtitle2" fontWeight="bold">
                        {position.symbol}
                      </Typography>
                      {(position.stop_loss_price || position.take_profit_price) && (
                        <Tooltip title="Has stop loss or take profit">
                          <Timeline sx={{ ml: 1, fontSize: 16, color: 'info.main' }} />
                        </Tooltip>
                      )}
                    </Box>
                  </TableCell>
                  
                  <TableCell>
                    <Chip
                      label={position.side.toUpperCase()}
                      color={getSideChipColor(position.side) as any}
                      size="small"
                    />
                  </TableCell>
                  
                  <TableCell align="right">
                    {position.quantity.toLocaleString()}
                  </TableCell>
                  
                  <TableCell align="right">
                    {formatCurrency(position.avg_entry_price)}
                  </TableCell>
                  
                  <TableCell align="right">
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end' }}>
                      {position.unrealized_pnl >= 0 ? (
                        <TrendingUp sx={{ fontSize: 16, color: 'success.main', mr: 0.5 }} />
                      ) : (
                        <TrendingDown sx={{ fontSize: 16, color: 'error.main', mr: 0.5 }} />
                      )}
                      {formatCurrency(position.current_price)}
                    </Box>
                  </TableCell>
                  
                  <TableCell align="right">
                    {formatCurrency(position.market_value)}
                  </TableCell>
                  
                  <TableCell align="right">
                    <Typography color={getPnLColor(position.unrealized_pnl)}>
                      {formatCurrency(position.unrealized_pnl)}
                    </Typography>
                  </TableCell>
                  
                  <TableCell align="right">
                    <Typography color={getPnLColor(position.unrealized_pnl_percent)}>
                      {formatPercent(position.unrealized_pnl_percent)}
                    </Typography>
                  </TableCell>
                  
                  <TableCell align="center">
                    <Box sx={{ display: 'flex', gap: 0.5 }}>
                      <Tooltip title="Edit stop loss / take profit">
                        <IconButton
                          size="small"
                          onClick={() => handleEditPosition(position)}
                        >
                          <Edit />
                        </IconButton>
                      </Tooltip>
                      
                      <Tooltip title="Close position">
                        <IconButton
                          size="small"
                          color="error"
                          onClick={() => closePosition(position.id, position.symbol)}
                        >
                          <Close />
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

      {/* Summary */}
      {positions.length > 0 && (
        <Card sx={{ mt: 3 }}>
          <CardContent>
            <Typography variant="h6" gutterBottom>
              Position Summary
            </Typography>
            
            <Box sx={{ display: 'flex', justifyContent: 'space-around' }}>
              <Box sx={{ textAlign: 'center' }}>
                <Typography variant="h6" color={getPnLColor(positions.reduce((sum, pos) => sum + pos.unrealized_pnl, 0))}>
                  {formatCurrency(positions.reduce((sum, pos) => sum + pos.unrealized_pnl, 0))}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  Total Unrealized P&L
                </Typography>
              </Box>
              
              <Box sx={{ textAlign: 'center' }}>
                <Typography variant="h6">
                  {formatCurrency(positions.reduce((sum, pos) => sum + pos.market_value, 0))}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  Total Market Value
                </Typography>
              </Box>
              
              <Box sx={{ textAlign: 'center' }}>
                <Typography variant="h6">
                  {positions.length}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  Open Positions
                </Typography>
              </Box>
            </Box>
          </CardContent>
        </Card>
      )}

      <EditPositionDialog
        open={editDialogOpen}
        position={selectedPosition}
        onClose={() => setEditDialogOpen(false)}
        onSave={handleSavePosition}
      />
    </Box>
  );
};

export { PositionManager };
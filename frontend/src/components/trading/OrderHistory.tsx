import React, { useState, useEffect } from 'react';
import {
  Box,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Chip,
  Typography,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  TextField,
  Button,
  Alert,
  LinearProgress,
  IconButton,
  Tooltip
} from '@mui/material';
import {
  Refresh,
  Cancel,
  CheckCircle,
  Error,
  Schedule,
  Info
} from '@mui/icons-material';

interface OrderHistoryProps {
  accountId: string;
}

interface Order {
  id: string;
  symbol: string;
  side: 'buy' | 'sell';
  order_type: string;
  quantity: number;
  filled_quantity: number;
  limit_price?: number;
  stop_price?: number;
  status: string;
  avg_fill_price?: number;
  commission: number;
  created_at: string;
  filled_at?: string;
  cancelled_at?: string;
  notes?: string;
}

const OrderHistory: React.FC<OrderHistoryProps> = ({ accountId }) => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState('all');
  const [symbolFilter, setSymbolFilter] = useState('');

  useEffect(() => {
    loadOrders();
  }, [accountId, statusFilter, symbolFilter]);

  const loadOrders = async () => {
    try {
      setError(null);
      
      let url = `/api/v1/trading/orders?account_id=${accountId}&limit=100`;
      if (statusFilter !== 'all') {
        url += `&status=${statusFilter}`;
      }
      if (symbolFilter) {
        url += `&symbol=${symbolFilter.toUpperCase()}`;
      }

      const response = await fetch(url);
      
      if (response.ok) {
        const data = await response.json();
        setOrders(data);
      } else {
        // Mock data for demo
        const mockOrders: Order[] = [
          {
            id: '1',
            symbol: 'AAPL',
            side: 'buy',
            order_type: 'market',
            quantity: 100,
            filled_quantity: 100,
            status: 'filled',
            avg_fill_price: 148.50,
            commission: 0.50,
            created_at: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(), // 2 hours ago
            filled_at: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString()
          },
          {
            id: '2',
            symbol: 'GOOGL',
            side: 'buy',
            order_type: 'limit',
            quantity: 10,
            filled_quantity: 10,
            limit_price: 2485.00,
            status: 'filled',
            avg_fill_price: 2480.00,
            commission: 1.00,
            created_at: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(), // 1 day ago
            filled_at: new Date(Date.now() - 23 * 60 * 60 * 1000).toISOString()
          },
          {
            id: '3',
            symbol: 'TSLA',
            side: 'buy',
            order_type: 'limit',
            quantity: 50,
            filled_quantity: 0,
            limit_price: 195.00,
            status: 'submitted',
            commission: 0,
            created_at: new Date(Date.now() - 30 * 60 * 1000).toISOString(), // 30 min ago
            notes: 'Waiting for price to drop'
          },
          {
            id: '4',
            symbol: 'MSFT',
            side: 'sell',
            order_type: 'market',
            quantity: 75,
            filled_quantity: 0,
            status: 'cancelled',
            commission: 0,
            created_at: new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString(), // 3 hours ago
            cancelled_at: new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString()
          }
        ];
        setOrders(mockOrders);
      }
    } catch (err) {
      setError('Failed to load order history');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const cancelOrder = async (orderId: string, symbol: string) => {
    if (!window.confirm(`Are you sure you want to cancel the order for ${symbol}?`)) {
      return;
    }

    try {
      const response = await fetch(`/api/v1/trading/orders/${orderId}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        alert('Order cancelled successfully');
        await loadOrders();
      } else {
        alert('Failed to cancel order');
      }
    } catch (error) {
      alert('Failed to cancel order');
      console.error('Cancel order error:', error);
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'filled':
        return <CheckCircle color="success" />;
      case 'cancelled':
      case 'rejected':
        return <Error color="error" />;
      case 'submitted':
      case 'pending':
        return <Schedule color="warning" />;
      case 'partially_filled':
        return <Info color="info" />;
      default:
        return <Info />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'filled':
        return 'success';
      case 'cancelled':
      case 'rejected':
        return 'error';
      case 'submitted':
      case 'pending':
        return 'warning';
      case 'partially_filled':
        return 'info';
      default:
        return 'default';
    }
  };

  const getSideColor = (side: string) => {
    return side === 'buy' ? 'success' : 'error';
  };

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(value);
  };

  const formatDateTime = (dateString: string) => {
    return new Date(dateString).toLocaleString();
  };

  const canCancelOrder = (status: string) => {
    return ['pending', 'submitted', 'partially_filled'].includes(status);
  };

  if (loading) {
    return (
      <Box>
        <Typography variant="h6" gutterBottom>
          Loading order history...
        </Typography>
        <LinearProgress />
      </Box>
    );
  }

  if (error) {
    return (
      <Alert severity="error">
        {error}
        <Button onClick={loadOrders} sx={{ ml: 2 }}>
          Retry
        </Button>
      </Alert>
    );
  }

  return (
    <Box>
      {/* Filters */}
      <Box sx={{ display: 'flex', gap: 2, mb: 3, alignItems: 'center' }}>
        <FormControl size="small" sx={{ minWidth: 120 }}>
          <InputLabel>Status</InputLabel>
          <Select
            value={statusFilter}
            label="Status"
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <MenuItem value="all">All</MenuItem>
            <MenuItem value="filled">Filled</MenuItem>
            <MenuItem value="submitted">Submitted</MenuItem>
            <MenuItem value="cancelled">Cancelled</MenuItem>
            <MenuItem value="rejected">Rejected</MenuItem>
          </Select>
        </FormControl>

        <TextField
          size="small"
          label="Symbol"
          value={symbolFilter}
          onChange={(e) => setSymbolFilter(e.target.value)}
          placeholder="AAPL"
          sx={{ width: 120 }}
        />

        <Button
          startIcon={<Refresh />}
          onClick={loadOrders}
          size="small"
        >
          Refresh
        </Button>

        <Typography variant="body2" color="text.secondary" sx={{ ml: 'auto' }}>
          {orders.length} orders
        </Typography>
      </Box>

      {orders.length === 0 ? (
        <Alert severity="info">
          No orders found. Try adjusting your filters or place your first order.
        </Alert>
      ) : (
        <TableContainer component={Paper}>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Symbol</TableCell>
                <TableCell>Side</TableCell>
                <TableCell>Type</TableCell>
                <TableCell align="right">Quantity</TableCell>
                <TableCell align="right">Filled</TableCell>
                <TableCell align="right">Price</TableCell>
                <TableCell align="right">Avg Fill</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Created</TableCell>
                <TableCell align="center">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {orders.map((order) => (
                <TableRow key={order.id} hover>
                  <TableCell>
                    <Typography variant="subtitle2" fontWeight="bold">
                      {order.symbol}
                    </Typography>
                  </TableCell>
                  
                  <TableCell>
                    <Chip
                      label={order.side.toUpperCase()}
                      color={getSideColor(order.side) as any}
                      size="small"
                    />
                  </TableCell>
                  
                  <TableCell>
                    <Typography variant="body2" sx={{ textTransform: 'capitalize' }}>
                      {order.order_type.replace('_', ' ')}
                    </Typography>
                  </TableCell>
                  
                  <TableCell align="right">
                    {order.quantity.toLocaleString()}
                  </TableCell>
                  
                  <TableCell align="right">
                    <Box>
                      <Typography variant="body2">
                        {order.filled_quantity.toLocaleString()}
                      </Typography>
                      {order.quantity > order.filled_quantity && (
                        <Typography variant="caption" color="text.secondary">
                          ({((order.filled_quantity / order.quantity) * 100).toFixed(0)}%)
                        </Typography>
                      )}
                    </Box>
                  </TableCell>
                  
                  <TableCell align="right">
                    {order.limit_price && (
                      <Typography variant="body2">
                        Limit: {formatCurrency(order.limit_price)}
                      </Typography>
                    )}
                    {order.stop_price && (
                      <Typography variant="body2">
                        Stop: {formatCurrency(order.stop_price)}
                      </Typography>
                    )}
                    {!order.limit_price && !order.stop_price && (
                      <Typography variant="body2" color="text.secondary">
                        Market
                      </Typography>
                    )}
                  </TableCell>
                  
                  <TableCell align="right">
                    {order.avg_fill_price ? (
                      <Typography variant="body2">
                        {formatCurrency(order.avg_fill_price)}
                      </Typography>
                    ) : (
                      <Typography variant="body2" color="text.secondary">
                        -
                      </Typography>
                    )}
                  </TableCell>
                  
                  <TableCell>
                    <Box sx={{ display: 'flex', alignItems: 'center' }}>
                      <Tooltip title={`Status: ${order.status}`}>
                        {getStatusIcon(order.status)}
                      </Tooltip>
                      <Chip
                        label={order.status.replace('_', ' ')}
                        color={getStatusColor(order.status) as any}
                        size="small"
                        sx={{ ml: 1, textTransform: 'capitalize' }}
                      />
                    </Box>
                  </TableCell>
                  
                  <TableCell>
                    <Typography variant="body2">
                      {formatDateTime(order.created_at)}
                    </Typography>
                    {order.filled_at && (
                      <Typography variant="caption" color="text.secondary">
                        Filled: {formatDateTime(order.filled_at)}
                      </Typography>
                    )}
                    {order.cancelled_at && (
                      <Typography variant="caption" color="text.secondary">
                        Cancelled: {formatDateTime(order.cancelled_at)}
                      </Typography>
                    )}
                  </TableCell>
                  
                  <TableCell align="center">
                    {canCancelOrder(order.status) && (
                      <Tooltip title="Cancel order">
                        <IconButton
                          size="small"
                          color="error"
                          onClick={() => cancelOrder(order.id, order.symbol)}
                        >
                          <Cancel />
                        </IconButton>
                      </Tooltip>
                    )}
                    {order.notes && (
                      <Tooltip title={order.notes}>
                        <IconButton size="small">
                          <Info />
                        </IconButton>
                      </Tooltip>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {/* Order Summary */}
      {orders.length > 0 && (
        <Box sx={{ mt: 3, display: 'flex', justifyContent: 'space-around' }}>
          <Box sx={{ textAlign: 'center' }}>
            <Typography variant="h6">
              {orders.filter(o => o.status === 'filled').length}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Filled Orders
            </Typography>
          </Box>
          
          <Box sx={{ textAlign: 'center' }}>
            <Typography variant="h6">
              {orders.filter(o => ['pending', 'submitted', 'partially_filled'].includes(o.status)).length}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Active Orders
            </Typography>
          </Box>
          
          <Box sx={{ textAlign: 'center' }}>
            <Typography variant="h6">
              {formatCurrency(orders.reduce((sum, o) => sum + o.commission, 0))}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Total Commissions
            </Typography>
          </Box>
        </Box>
      )}
    </Box>
  );
};

export { OrderHistory };
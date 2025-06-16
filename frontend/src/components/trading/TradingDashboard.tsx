import React, { useState, useEffect } from 'react';
import {
  Box,
  Grid,
  Card,
  CardContent,
  Typography,
  Tabs,
  Tab,
  Alert,
  CircularProgress,
  Button,
  Chip
} from '@mui/material';
import {
  TrendingUp,
  TrendingDown,
  Assessment,
  AccountBalance,
  Stop
} from '@mui/icons-material';

import { OrderEntry } from './OrderEntry.tsx';
import { PositionManager } from './PositionManager.tsx';
import { OrderHistory } from './OrderHistory.tsx';
import { RiskMonitor } from './RiskMonitor.tsx';

interface TradingDashboardProps {
  accountId: string;
}

interface AccountSummary {
  current_balance: number;
  buying_power: number;
  equity: number;
  total_pnl: number;
  total_positions: number;
  daily_pnl: number;
}

interface TabPanelProps {
  children?: React.ReactNode;
  index: number;
  value: number;
}

function TabPanel(props: TabPanelProps) {
  const { children, value, index, ...other } = props;

  return (
    <div
      role="tabpanel"
      hidden={value !== index}
      id={`trading-tabpanel-${index}`}
      aria-labelledby={`trading-tab-${index}`}
      {...other}
    >
      {value === index && <Box sx={{ p: 3 }}>{children}</Box>}
    </div>
  );
}

const TradingDashboard: React.FC<TradingDashboardProps> = ({ accountId }) => {
  const [selectedTab, setSelectedTab] = useState(0);
  const [accountSummary, setAccountSummary] = useState<AccountSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [emergencyMode, setEmergencyMode] = useState(false);

  useEffect(() => {
    loadAccountSummary();
    // Set up periodic refresh
    const interval = setInterval(loadAccountSummary, 30000); // 30 seconds
    return () => clearInterval(interval);
  }, [accountId]);

  const loadAccountSummary = async () => {
    try {
      setError(null);
      
      // Load account balance (mock for now)
      // const accountResponse = await fetch(`/api/v1/trading/accounts/${accountId}`);
      
      // Load position summary
      const positionResponse = await fetch(`/api/v1/trading/positions/summary?account_id=${accountId}`);
      
      if (positionResponse.ok) {
        const positionData = await positionResponse.json();
        
        // Mock account data for demo
        const mockAccountSummary: AccountSummary = {
          current_balance: 98500.00,
          buying_power: 95000.00,
          equity: 101250.00,
          total_pnl: positionData.total_pnl || 1250.00,
          total_positions: positionData.total_positions || 0,
          daily_pnl: 750.00 // Mock daily P&L
        };
        
        setAccountSummary(mockAccountSummary);
      } else {
        setError('Failed to load account data');
      }
    } catch (err) {
      setError('Error loading account summary');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleEmergencyStop = async () => {
    try {
      setEmergencyMode(true);
      const response = await fetch(`/api/v1/trading/emergency-stop`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ account_id: accountId }),
      });

      if (response.ok) {
        alert('Emergency stop executed. All orders cancelled and positions closed.');
        await loadAccountSummary();
      } else {
        alert('Emergency stop failed. Please contact support.');
      }
    } catch (error) {
      console.error('Emergency stop error:', error);
      alert('Emergency stop failed. Please contact support.');
    } finally {
      setEmergencyMode(false);
    }
  };

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(value);
  };

  const getPnLColor = (value: number) => {
    return value >= 0 ? 'success.main' : 'error.main';
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', p: 3 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (error) {
    return (
      <Alert severity="error" sx={{ m: 3 }}>
        {error}
        <Button onClick={loadAccountSummary} sx={{ ml: 2 }}>
          Retry
        </Button>
      </Alert>
    );
  }

  return (
    <Box sx={{ width: '100%' }}>
      {/* Account Summary Cards */}
      <Grid container spacing={3} sx={{ mb: 3 }}>
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                <AccountBalance color="primary" sx={{ mr: 1 }} />
                <Typography variant="subtitle2" color="text.secondary">
                  Account Balance
                </Typography>
              </Box>
              <Typography variant="h5" fontWeight="bold">
                {formatCurrency(accountSummary?.current_balance || 0)}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Buying Power: {formatCurrency(accountSummary?.buying_power || 0)}
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                <Assessment color="info" sx={{ mr: 1 }} />
                <Typography variant="subtitle2" color="text.secondary">
                  Total Equity
                </Typography>
              </Box>
              <Typography variant="h5" fontWeight="bold">
                {formatCurrency(accountSummary?.equity || 0)}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Positions: {accountSummary?.total_positions || 0}
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                <TrendingUp color="success" sx={{ mr: 1 }} />
                <Typography variant="subtitle2" color="text.secondary">
                  Total P&L
                </Typography>
              </Box>
              <Typography 
                variant="h5" 
                fontWeight="bold" 
                color={getPnLColor(accountSummary?.total_pnl || 0)}
              >
                {formatCurrency(accountSummary?.total_pnl || 0)}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {accountSummary?.total_pnl && accountSummary.total_pnl >= 0 ? '+' : ''}
                {((accountSummary?.total_pnl || 0) / 100000 * 100).toFixed(2)}%
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                <TrendingDown color="warning" sx={{ mr: 1 }} />
                <Typography variant="subtitle2" color="text.secondary">
                  Daily P&L
                </Typography>
              </Box>
              <Typography 
                variant="h5" 
                fontWeight="bold" 
                color={getPnLColor(accountSummary?.daily_pnl || 0)}
              >
                {formatCurrency(accountSummary?.daily_pnl || 0)}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Today's Performance
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Emergency Controls */}
      <Box sx={{ mb: 3, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Chip
            label="Paper Trading"
            color="info"
            variant="outlined"
            size="small"
          />
          <Chip
            label="Risk Level: Normal"
            color="success"
            variant="outlined"
            size="small"
          />
        </Box>
        
        <Button
          variant="contained"
          color="error"
          startIcon={<Stop />}
          onClick={handleEmergencyStop}
          disabled={emergencyMode}
          size="small"
        >
          {emergencyMode ? 'Stopping...' : 'Emergency Stop'}
        </Button>
      </Box>

      {/* Trading Interface Tabs */}
      <Card>
        <Box sx={{ borderBottom: 1, borderColor: 'divider' }}>
          <Tabs 
            value={selectedTab} 
            onChange={(e, newValue) => setSelectedTab(newValue)}
            variant="fullWidth"
          >
            <Tab label="Place Order" />
            <Tab label="Positions" />
            <Tab label="Order History" />
            <Tab label="Risk Monitor" />
          </Tabs>
        </Box>

        <TabPanel value={selectedTab} index={0}>
          <OrderEntry 
            accountId={accountId} 
            onOrderPlaced={loadAccountSummary}
          />
        </TabPanel>

        <TabPanel value={selectedTab} index={1}>
          <PositionManager 
            accountId={accountId}
            onPositionUpdate={loadAccountSummary}
          />
        </TabPanel>

        <TabPanel value={selectedTab} index={2}>
          <OrderHistory accountId={accountId} />
        </TabPanel>

        <TabPanel value={selectedTab} index={3}>
          <RiskMonitor accountId={accountId} />
        </TabPanel>
      </Card>
    </Box>
  );
};

export { TradingDashboard };
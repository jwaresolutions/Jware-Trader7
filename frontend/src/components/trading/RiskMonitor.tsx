import React, { useState, useEffect } from 'react';
import {
  Box,
  Card,
  CardContent,
  Typography,
  Grid,
  Alert,
  LinearProgress,
  Chip,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  
  Button,
  Switch,
  FormControlLabel
} from '@mui/material';
import {
  Warning,
  Error,
  CheckCircle,
  TrendingDown,
  AccountBalance,
  Speed,
  Security
} from '@mui/icons-material';

interface RiskMonitorProps {
  accountId: string;
}

interface RiskMetrics {
  account_equity: number;
  buying_power: number;
  daily_pnl: number;
  daily_loss_limit: number;
  max_position_size: number;
  open_positions: number;
  max_open_positions: number;
  portfolio_concentration: number;
  largest_position_percent: number;
  total_exposure: number;
}

interface RiskEvent {
  id: string;
  event_type: string;
  severity: 'warning' | 'critical' | 'emergency';
  description: string;
  created_at: string;
  resolved: boolean;
}

interface RiskLimit {
  name: string;
  current: number;
  limit: number;
  percentage: number;
  status: 'safe' | 'warning' | 'danger';
}

const RiskMonitor: React.FC<RiskMonitorProps> = ({ accountId }) => {
  const [riskMetrics, setRiskMetrics] = useState<RiskMetrics | null>(null);
  const [riskEvents, setRiskEvents] = useState<RiskEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [alertsEnabled, setAlertsEnabled] = useState(true);
  const [autoStopEnabled, setAutoStopEnabled] = useState(false);

  useEffect(() => {
    loadRiskData();
    // Set up periodic refresh
    const interval = setInterval(loadRiskData, 30000); // 30 seconds
    return () => clearInterval(interval);
  }, [accountId]);

  const loadRiskData = async () => {
    try {
      setError(null);
      
      // Load risk metrics and events
      // For demo, using mock data
      const mockMetrics: RiskMetrics = {
        account_equity: 101250.00,
        buying_power: 95000.00,
        daily_pnl: 750.00,
        daily_loss_limit: 5000.00,
        max_position_size: 0.10, // 10%
        open_positions: 2,
        max_open_positions: 10,
        portfolio_concentration: 0.65, // 65% in top 3 positions
        largest_position_percent: 0.35, // 35% in largest position
        total_exposure: 40275.00
      };

      const mockEvents: RiskEvent[] = [
        {
          id: '1',
          event_type: 'position_concentration',
          severity: 'warning',
          description: 'Portfolio concentration in AAPL exceeds 30%',
          created_at: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
          resolved: false
        },
        {
          id: '2',
          event_type: 'daily_gain_alert',
          severity: 'warning',
          description: 'Daily P&L has exceeded $500 profit',
          created_at: new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString(),
          resolved: true
        }
      ];

      setRiskMetrics(mockMetrics);
      setRiskEvents(mockEvents);
    } catch (err) {
      setError('Failed to load risk data');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const calculateRiskLimits = (): RiskLimit[] => {
    if (!riskMetrics) return [];

    return [
      {
        name: 'Daily Loss Limit',
        current: Math.abs(Math.min(riskMetrics.daily_pnl, 0)),
        limit: riskMetrics.daily_loss_limit,
        percentage: (Math.abs(Math.min(riskMetrics.daily_pnl, 0)) / riskMetrics.daily_loss_limit) * 100,
        status: Math.abs(Math.min(riskMetrics.daily_pnl, 0)) > riskMetrics.daily_loss_limit * 0.8 ? 'danger' : 
                Math.abs(Math.min(riskMetrics.daily_pnl, 0)) > riskMetrics.daily_loss_limit * 0.5 ? 'warning' : 'safe'
      },
      {
        name: 'Position Count',
        current: riskMetrics.open_positions,
        limit: riskMetrics.max_open_positions,
        percentage: (riskMetrics.open_positions / riskMetrics.max_open_positions) * 100,
        status: riskMetrics.open_positions > riskMetrics.max_open_positions * 0.8 ? 'danger' : 
                riskMetrics.open_positions > riskMetrics.max_open_positions * 0.6 ? 'warning' : 'safe'
      },
      {
        name: 'Portfolio Concentration',
        current: riskMetrics.portfolio_concentration * 100,
        limit: 70, // 70% concentration limit
        percentage: (riskMetrics.portfolio_concentration / 0.7) * 100,
        status: riskMetrics.portfolio_concentration > 0.6 ? 'danger' : 
                riskMetrics.portfolio_concentration > 0.4 ? 'warning' : 'safe'
      },
      {
        name: 'Largest Position',
        current: riskMetrics.largest_position_percent * 100,
        limit: riskMetrics.max_position_size * 100,
        percentage: (riskMetrics.largest_position_percent / riskMetrics.max_position_size) * 100,
        status: riskMetrics.largest_position_percent > riskMetrics.max_position_size * 0.8 ? 'danger' : 
                riskMetrics.largest_position_percent > riskMetrics.max_position_size * 0.6 ? 'warning' : 'safe'
      }
    ];
  };

  const getOverallRiskLevel = (): { level: string; color: string; icon: React.ReactNode } => {
    const limits = calculateRiskLimits();
    const dangerCount = limits.filter(l => l.status === 'danger').length;
    const warningCount = limits.filter(l => l.status === 'warning').length;
    const unresolvedEvents = riskEvents.filter(e => !e.resolved && e.severity !== 'warning').length;

    if (dangerCount > 0 || unresolvedEvents > 0) {
      return { level: 'High Risk', color: 'error.main', icon: <Error color="error" /> };
    } else if (warningCount > 1) {
      return { level: 'Medium Risk', color: 'warning.main', icon: <Warning color="warning" /> };
    } else if (warningCount > 0) {
      return { level: 'Low Risk', color: 'info.main', icon: <Warning color="warning" /> };
    } else {
      return { level: 'Normal', color: 'success.main', icon: <CheckCircle color="success" /> };
    }
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'emergency': return 'error';
      case 'critical': return 'error';
      case 'warning': return 'warning';
      default: return 'info';
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'danger': return 'error';
      case 'warning': return 'warning';
      case 'safe': return 'success';
      default: return 'info';
    }
  };

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(value);
  };

  const formatPercent = (value: number) => {
    return `${value.toFixed(1)}%`;
  };

  if (loading) {
    return (
      <Box>
        <Typography variant="h6" gutterBottom>
          Loading risk data...
        </Typography>
        <LinearProgress />
      </Box>
    );
  }

  if (error) {
    return (
      <Alert severity="error">
        {error}
        <Button onClick={loadRiskData} sx={{ ml: 2 }}>
          Retry
        </Button>
      </Alert>
    );
  }

  if (!riskMetrics) {
    return <Alert severity="info">No risk data available</Alert>;
  }

  const riskLevel = getOverallRiskLevel();
  const riskLimits = calculateRiskLimits();

  return (
    <Box>
      <Grid container spacing={3}>
        {/* Overall Risk Status */}
        <Grid item xs={12}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Box sx={{ display: 'flex', alignItems: 'center' }}>
                  {riskLevel.icon}
                  <Typography variant="h6" sx={{ ml: 1, color: riskLevel.color }}>
                    Risk Level: {riskLevel.level}
                  </Typography>
                </Box>
                
                <Box sx={{ display: 'flex', gap: 2 }}>
                  <FormControlLabel
                    control={
                      <Switch
                        checked={alertsEnabled}
                        onChange={(e) => setAlertsEnabled(e.target.checked)}
                      />
                    }
                    label="Risk Alerts"
                  />
                  <FormControlLabel
                    control={
                      <Switch
                        checked={autoStopEnabled}
                        onChange={(e) => setAutoStopEnabled(e.target.checked)}
                      />
                    }
                    label="Auto-Stop"
                  />
                </Box>
              </Box>
            </CardContent>
          </Card>
        </Grid>

        {/* Risk Metrics Cards */}
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                <TrendingDown color="warning" sx={{ mr: 1 }} />
                <Typography variant="subtitle2" color="text.secondary">
                  Daily P&L
                </Typography>
              </Box>
              <Typography variant="h6" color={riskMetrics.daily_pnl >= 0 ? 'success.main' : 'error.main'}>
                {formatCurrency(riskMetrics.daily_pnl)}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Limit: {formatCurrency(riskMetrics.daily_loss_limit)}
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                <AccountBalance color="info" sx={{ mr: 1 }} />
                <Typography variant="subtitle2" color="text.secondary">
                  Total Exposure
                </Typography>
              </Box>
              <Typography variant="h6">
                {formatCurrency(riskMetrics.total_exposure)}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {formatPercent((riskMetrics.total_exposure / riskMetrics.account_equity) * 100)} of equity
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                <Speed color="warning" sx={{ mr: 1 }} />
                <Typography variant="subtitle2" color="text.secondary">
                  Concentration Risk
                </Typography>
              </Box>
              <Typography variant="h6">
                {formatPercent(riskMetrics.portfolio_concentration * 100)}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Top 3 positions
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                <Security color="primary" sx={{ mr: 1 }} />
                <Typography variant="subtitle2" color="text.secondary">
                  Open Positions
                </Typography>
              </Box>
              <Typography variant="h6">
                {riskMetrics.open_positions} / {riskMetrics.max_open_positions}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {formatPercent((riskMetrics.open_positions / riskMetrics.max_open_positions) * 100)} capacity
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        {/* Risk Limits Table */}
        <Grid item xs={12} md={8}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Risk Limits
              </Typography>
              
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Metric</TableCell>
                      <TableCell align="right">Current</TableCell>
                      <TableCell align="right">Limit</TableCell>
                      <TableCell align="right">Usage</TableCell>
                      <TableCell align="center">Status</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {riskLimits.map((limit) => (
                      <TableRow key={limit.name}>
                        <TableCell>{limit.name}</TableCell>
                        <TableCell align="right">
                          {limit.name.includes('Daily Loss') || limit.name.includes('Exposure') ? 
                            formatCurrency(limit.current) : 
                            limit.name.includes('%') || limit.name.includes('Concentration') || limit.name.includes('Position') && limit.current > 10 ?
                            formatPercent(limit.current) :
                            limit.current.toString()
                          }
                        </TableCell>
                        <TableCell align="right">
                          {limit.name.includes('Daily Loss') || limit.name.includes('Exposure') ? 
                            formatCurrency(limit.limit) : 
                            limit.name.includes('%') || limit.name.includes('Concentration') || limit.name.includes('Position') && limit.limit > 10 ?
                            formatPercent(limit.limit) :
                            limit.limit.toString()
                          }
                        </TableCell>
                        <TableCell align="right">
                          <Box sx={{ display: 'flex', alignItems: 'center' }}>
                            <LinearProgress
                              variant="determinate"
                              value={Math.min(limit.percentage, 100)}
                              color={getStatusColor(limit.status) as any}
                              sx={{ width: 60, mr: 1 }}
                            />
                            <Typography variant="body2">
                              {formatPercent(limit.percentage)}
                            </Typography>
                          </Box>
                        </TableCell>
                        <TableCell align="center">
                          <Chip
                            label={limit.status.toUpperCase()}
                            color={getStatusColor(limit.status) as any}
                            size="small"
                          />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </CardContent>
          </Card>
        </Grid>

        {/* Risk Events */}
        <Grid item xs={12} md={4}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Risk Events
              </Typography>
              
              {riskEvents.length === 0 ? (
                <Typography variant="body2" color="text.secondary">
                  No risk events
                </Typography>
              ) : (
                <Box sx={{ maxHeight: 300, overflow: 'auto' }}>
                  {riskEvents.map((event) => (
                    <Alert
                      key={event.id}
                      severity={getSeverityColor(event.severity) as any}
                      sx={{ mb: 1 }}
                      variant={event.resolved ? 'outlined' : 'filled'}
                    >
                      <Typography variant="body2">
                        {event.description}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {new Date(event.created_at).toLocaleString()}
                      </Typography>
                      {event.resolved && (
                        <Chip 
                          label="Resolved" 
                          size="small" 
                          color="success"
                          sx={{ ml: 1 }}
                        />
                      )}
                    </Alert>
                  ))}
                </Box>
              )}
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
};

export { RiskMonitor };
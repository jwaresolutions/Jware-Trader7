import React, { useState } from 'react';
import {
  Box,
  Card,
  CardContent,
  Typography,
  Grid,
  Tabs,
  Tab,
  Button,
  CircularProgress,
  Alert,
  Chip
} from '@mui/material';
import { PlayArrow, Assessment, Compare, TuneRounded } from '@mui/icons-material';

import { BacktestRunner } from '../components/backtesting/BacktestRunner.tsx';
import { BacktestResults } from '../components/backtesting/BacktestResults.tsx';
import { StrategyComparison } from '../components/backtesting/StrategyComparison.tsx';
import { ParameterOptimization } from '../components/backtesting/ParameterOptimization.tsx';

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
      id={`backtest-tabpanel-${index}`}
      aria-labelledby={`backtest-tab-${index}`}
      {...other}
    >
      {value === index && (
        <Box sx={{ p: 3 }}>
          {children}
        </Box>
      )}
    </div>
  );
}

function a11yProps(index: number) {
  return {
    id: `backtest-tab-${index}`,
    'aria-controls': `backtest-tabpanel-${index}`,
  };
}

const Backtesting: React.FC = () => {
  const [tabValue, setTabValue] = useState(0);
  const [recentResults, setRecentResults] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const handleTabChange = (event: React.SyntheticEvent, newValue: number) => {
    setTabValue(newValue);
  };

  const handleBacktestComplete = (result: any) => {
    // Add new result to the top of recent results
    setRecentResults(prev => [result, ...prev.slice(0, 4)]);
  };

  return (
    <Box sx={{ p: 3 }}>
      {/* Header */}
      <Box sx={{ mb: 4 }}>
        <Typography variant="h4" component="h1" gutterBottom>
          Strategy Backtesting
        </Typography>
        <Typography variant="body1" color="text.secondary">
          Test your trading strategies against historical data to evaluate performance and optimize parameters.
        </Typography>
      </Box>

      {/* Quick Stats */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                <PlayArrow color="primary" sx={{ mr: 1 }} />
                <Typography variant="h6">Quick Backtest</Typography>
              </Box>
              <Typography variant="body2" color="text.secondary">
                Run a fast backtest on recent data
              </Typography>
              <Chip 
                label="1-Year Default" 
                size="small" 
                color="primary" 
                variant="outlined" 
                sx={{ mt: 1 }}
              />
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                <Assessment color="success" sx={{ mr: 1 }} />
                <Typography variant="h6">Results</Typography>
              </Box>
              <Typography variant="body2" color="text.secondary">
                View detailed performance metrics
              </Typography>
              <Chip 
                label={`${recentResults.length} Recent`} 
                size="small" 
                color="success" 
                variant="outlined" 
                sx={{ mt: 1 }}
              />
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                <Compare color="info" sx={{ mr: 1 }} />
                <Typography variant="h6">Compare</Typography>
              </Box>
              <Typography variant="body2" color="text.secondary">
                Compare multiple strategies
              </Typography>
              <Chip 
                label="Side by Side" 
                size="small" 
                color="info" 
                variant="outlined" 
                sx={{ mt: 1 }}
              />
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                <TuneRounded color="warning" sx={{ mr: 1 }} />
                <Typography variant="h6">Optimize</Typography>
              </Box>
              <Typography variant="body2" color="text.secondary">
                Find optimal parameters
              </Typography>
              <Chip 
                label="Grid Search" 
                size="small" 
                color="warning" 
                variant="outlined" 
                sx={{ mt: 1 }}
              />
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Loading Indicator */}
      {isLoading && (
        <Alert 
          severity="info" 
          sx={{ mb: 3 }}
          icon={<CircularProgress size={20} />}
        >
          Running backtest... This may take a few moments.
        </Alert>
      )}

      {/* Main Content Tabs */}
      <Card>
        <Box sx={{ borderBottom: 1, borderColor: 'divider' }}>
          <Tabs value={tabValue} onChange={handleTabChange} aria-label="backtesting tabs">
            <Tab 
              label="Run Backtest" 
              icon={<PlayArrow />} 
              iconPosition="start"
              {...a11yProps(0)} 
            />
            <Tab 
              label="Results" 
              icon={<Assessment />} 
              iconPosition="start"
              {...a11yProps(1)} 
            />
            <Tab 
              label="Compare Strategies" 
              icon={<Compare />} 
              iconPosition="start"
              {...a11yProps(2)} 
            />
            <Tab 
              label="Optimize Parameters" 
              icon={<TuneRounded />} 
              iconPosition="start"
              {...a11yProps(3)} 
            />
          </Tabs>
        </Box>

        <TabPanel value={tabValue} index={0}>
          <BacktestRunner 
            onBacktestStart={() => setIsLoading(true)}
            onBacktestComplete={(result) => {
              setIsLoading(false);
              handleBacktestComplete(result);
            }}
            onBacktestError={() => setIsLoading(false)}
          />
        </TabPanel>

        <TabPanel value={tabValue} index={1}>
          <BacktestResults recentResults={recentResults} />
        </TabPanel>

        <TabPanel value={tabValue} index={2}>
          <StrategyComparison 
            onComparisonStart={() => setIsLoading(true)}
            onComparisonComplete={() => setIsLoading(false)}
          />
        </TabPanel>

        <TabPanel value={tabValue} index={3}>
          <ParameterOptimization 
            onOptimizationStart={() => setIsLoading(true)}
            onOptimizationComplete={() => setIsLoading(false)}
          />
        </TabPanel>
      </Card>

      {/* Recent Results Summary */}
      {recentResults.length > 0 && (
        <Card sx={{ mt: 3 }}>
          <CardContent>
            <Typography variant="h6" gutterBottom>
              Recent Backtest Results
            </Typography>
            <Grid container spacing={2}>
              {recentResults.slice(0, 3).map((result, index) => (
                <Grid item xs={12} md={4} key={index}>
                  <Box
                    sx={{
                      p: 2,
                      border: 1,
                      borderColor: 'divider',
                      borderRadius: 1,
                      backgroundColor: 'background.paper'
                    }}
                  >
                    <Typography variant="subtitle2" gutterBottom>
                      {result.name || `Backtest ${index + 1}`}
                    </Typography>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                      <Typography variant="body2" color="text.secondary">
                        Total Return:
                      </Typography>
                      <Typography 
                        variant="body2" 
                        color={result.total_return >= 0 ? 'success.main' : 'error.main'}
                        sx={{ fontWeight: 'bold' }}
                      >
                        {((result.total_return || 0) * 100).toFixed(2)}%
                      </Typography>
                    </Box>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                      <Typography variant="body2" color="text.secondary">
                        Sharpe Ratio:
                      </Typography>
                      <Typography variant="body2" sx={{ fontWeight: 'bold' }}>
                        {(result.sharpe_ratio || 0).toFixed(2)}
                      </Typography>
                    </Box>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                      <Typography variant="body2" color="text.secondary">
                        Max Drawdown:
                      </Typography>
                      <Typography 
                        variant="body2" 
                        color="error.main"
                        sx={{ fontWeight: 'bold' }}
                      >
                        {((result.max_drawdown || 0) * 100).toFixed(2)}%
                      </Typography>
                    </Box>
                  </Box>
                </Grid>
              ))}
            </Grid>
            {recentResults.length > 3 && (
              <Button 
                variant="outlined" 
                sx={{ mt: 2 }}
                onClick={() => setTabValue(1)}
              >
                View All Results
              </Button>
            )}
          </CardContent>
        </Card>
      )}
    </Box>
  );
};

export default Backtesting;
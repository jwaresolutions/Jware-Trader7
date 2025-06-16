import React, { useState, useEffect } from 'react';
import {
  Container,
  Typography,
  Box,
  Card,
  CardContent,
  TextField,
  Button,
  Alert,
  Tabs,
  Tab,
  Grid,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Switch,
  FormControlLabel,
  Chip,
  Divider
} from '@mui/material';
import {
  Save,
  Key,
  Security,
  TrendingUp,
  Settings as SettingsIcon,
  Visibility,
  VisibilityOff,
  CheckCircle,
  Error,
  Info,
  PlayArrow
} from '@mui/icons-material';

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
      id={`settings-tabpanel-${index}`}
      aria-labelledby={`settings-tab-${index}`}
      {...other}
    >
      {value === index && <Box sx={{ p: 3 }}>{children}</Box>}
    </div>
  );
}

const Settings: React.FC = () => {
  const [selectedTab, setSelectedTab] = useState(0);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showKeys, setShowKeys] = useState(false);
  const [testResults, setTestResults] = useState<any>(null);
  const [testingEndpoints, setTestingEndpoints] = useState(false);

  // API Keys state
  const [apiKeys, setApiKeys] = useState({
    alpaca_api_key: '',
    alpaca_secret_key: '',
    alpaca_base_url: 'https://paper-api.alpaca.markets',
    polygon_api_key: '',
    polygon_base_url: 'https://api.polygon.io'
  });

  // Trading settings state
  const [tradingSettings, setTradingSettings] = useState({
    default_paper_trading: true,
    max_position_size: 10000,
    max_daily_loss: 1000,
    max_open_positions: 10,
    commission_rate: 0.005,
    slippage_rate: 0.001
  });

  // General settings state
  const [generalSettings, setGeneralSettings] = useState({
    market_data_provider: 'polygon',
    real_time_streaming: false,
    auto_save_strategies: true,
    notification_alerts: true,
    risk_warnings: true
  });

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    try {
      // Load API keys
      const apiKeysResponse = await fetch('/api/v1/settings/api-keys', {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (apiKeysResponse.ok) {
        const apiKeysData = await apiKeysResponse.json();
        if (apiKeysData.configured) {
          setApiKeys(prev => ({
            ...prev,
            alpaca_api_key: apiKeysData.alpaca_api_key || '',
            alpaca_secret_key: apiKeysData.alpaca_secret_key || '',
            alpaca_base_url: apiKeysData.alpaca_base_url || prev.alpaca_base_url,
            polygon_api_key: apiKeysData.polygon_api_key || '',
            polygon_base_url: apiKeysData.polygon_base_url || prev.polygon_base_url
          }));
        }
      }

      setSuccess('Settings loaded successfully');
    } catch (err) {
      setError('Failed to load settings');
    }
  };

  const saveApiKeys = async () => {
    setLoading(true);
    setError(null);
    setSuccess(null);

    try {
      const response = await fetch('/api/v1/settings/api-keys', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(apiKeys),
      });

      if (response.ok) {
        setSuccess('API keys saved successfully! Please restart the application for changes to take effect.');
      } else {
        setError('Failed to save API keys');
      }
    } catch (err) {
      setError('Network error while saving API keys');
    } finally {
      setLoading(false);
    }
  };

  const saveTradingSettings = async () => {
    setLoading(true);
    setError(null);
    setSuccess(null);

    try {
      const response = await fetch('/api/v1/settings/trading', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(tradingSettings),
      });

      if (response.ok) {
        setSuccess('Trading settings saved successfully!');
      } else {
        setError('Failed to save trading settings');
      }
    } catch (err) {
      setError('Network error while saving trading settings');
    } finally {
      setLoading(false);
    }
  };

  const saveGeneralSettings = async () => {
    setLoading(true);
    setError(null);
    setSuccess(null);

    try {
      const response = await fetch('/api/v1/settings/general', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(generalSettings),
      });

      if (response.ok) {
        setSuccess('General settings saved successfully!');
      } else {
        setError('Failed to save general settings');
      }
    } catch (err) {
      setError('Network error while saving general settings');
    } finally {
      setLoading(false);
    }
  };

  const testApiConnection = async () => {
    setLoading(true);
    setError(null);
    setSuccess(null);
    setTestResults(null);

    try {
      const response = await fetch('/api/v1/settings/test-connection', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(apiKeys),
      });

      if (response.ok) {
        const result = await response.json();
        setTestResults(result);
        setSuccess(`API connection test completed with ${result.status} status`);
      } else {
        const errorData = await response.json();
        setError(`API connection test failed: ${errorData.detail || 'Unknown error'}`);
      }
    } catch (err) {
      setError('Failed to test API connection');
    } finally {
      setLoading(false);
    }
  };

  const testIndividualEndpoints = async (provider: string) => {
    setTestingEndpoints(true);
    setError(null);

    try {
      const response = await fetch(`/api/v1/settings/test-endpoints?provider=${provider}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (response.ok) {
        const result = await response.json();
        setTestResults(prev => ({
          ...prev,
          endpointTests: {
            ...prev?.endpointTests,
            [provider]: result
          }
        }));
        setSuccess(`${provider} endpoint tests completed successfully`);
      } else {
        setError(`Failed to test ${provider} endpoints`);
      }
    } catch (err) {
      setError(`Failed to test ${provider} endpoints`);
    } finally {
      setTestingEndpoints(false);
    }
  };

  return (
    <Container maxWidth="lg" sx={{ py: 3 }}>
      <Box sx={{ mb: 3 }}>
        <Typography variant="h4" component="h1" fontWeight="bold" gutterBottom>
          Settings
        </Typography>
        <Typography variant="subtitle1" color="text.secondary">
          Configure your API keys and trading preferences
        </Typography>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      {success && (
        <Alert severity="success" sx={{ mb: 2 }}>
          {success}
        </Alert>
      )}

      <Card>
        <Box sx={{ borderBottom: 1, borderColor: 'divider' }}>
          <Tabs value={selectedTab} onChange={(e, newValue) => setSelectedTab(newValue)}>
            <Tab icon={<Key />} label="API Keys" />
            <Tab icon={<Security />} label="API Testing" />
            <Tab icon={<TrendingUp />} label="Trading" />
            <Tab icon={<SettingsIcon />} label="General" />
          </Tabs>
        </Box>

        {/* API Keys Tab */}
        <TabPanel value={selectedTab} index={0}>
          <Typography variant="h6" gutterBottom>
            API Configuration
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
            Configure your Alpaca and Polygon API keys for live trading and market data.
          </Typography>

          <Grid container spacing={3}>
            {/* Alpaca Configuration */}
            <Grid item xs={12}>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                <Typography variant="h6">Alpaca Trading API</Typography>
                <Chip label="Trading" color="primary" size="small" sx={{ ml: 2 }} />
              </Box>
            </Grid>

            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                label="Alpaca API Key"
                type={showKeys ? 'text' : 'password'}
                value={apiKeys.alpaca_api_key}
                onChange={(e) => setApiKeys({ ...apiKeys, alpaca_api_key: e.target.value })}
                placeholder="Enter your Alpaca API key"
                helperText="Get your API key from alpaca.markets"
              />
            </Grid>

            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                label="Alpaca Secret Key"
                type={showKeys ? 'text' : 'password'}
                value={apiKeys.alpaca_secret_key}
                onChange={(e) => setApiKeys({ ...apiKeys, alpaca_secret_key: e.target.value })}
                placeholder="Enter your Alpaca secret key"
                helperText="Keep this secret and secure"
              />
            </Grid>

            <Grid item xs={12}>
              <FormControl fullWidth>
                <InputLabel>Alpaca Environment</InputLabel>
                <Select
                  value={apiKeys.alpaca_base_url}
                  label="Alpaca Environment"
                  onChange={(e) => setApiKeys({ ...apiKeys, alpaca_base_url: e.target.value })}
                >
                  <MenuItem value="https://paper-api.alpaca.markets">Paper Trading (Recommended)</MenuItem>
                  <MenuItem value="https://api.alpaca.markets">Live Trading</MenuItem>
                </Select>
              </FormControl>
            </Grid>

            {/* Polygon Configuration */}
            <Grid item xs={12}>
              <Divider sx={{ my: 2 }} />
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                <Typography variant="h6">Polygon Market Data API</Typography>
                <Chip label="Market Data" color="secondary" size="small" sx={{ ml: 2 }} />
              </Box>
            </Grid>

            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                label="Polygon API Key"
                type={showKeys ? 'text' : 'password'}
                value={apiKeys.polygon_api_key}
                onChange={(e) => setApiKeys({ ...apiKeys, polygon_api_key: e.target.value })}
                placeholder="Enter your Polygon API key"
                helperText="Get your API key from polygon.io"
              />
            </Grid>

            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                label="Polygon Base URL"
                value={apiKeys.polygon_base_url}
                onChange={(e) => setApiKeys({ ...apiKeys, polygon_base_url: e.target.value })}
                disabled
                helperText="Default Polygon API endpoint"
              />
            </Grid>

            <Grid item xs={12}>
              <Box sx={{ display: 'flex', gap: 2 }}>
                <FormControlLabel
                  control={
                    <Switch
                      checked={showKeys}
                      onChange={(e) => setShowKeys(e.target.checked)}
                      icon={<VisibilityOff />}
                      checkedIcon={<Visibility />}
                    />
                  }
                  label="Show API Keys"
                />
              </Box>
            </Grid>

            <Grid item xs={12}>
              <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
                <Button
                  variant="contained"
                  onClick={saveApiKeys}
                  disabled={loading}
                  startIcon={<Save />}
                >
                  Save API Keys
                </Button>
              </Box>
            </Grid>
          </Grid>
        </TabPanel>

        {/* API Testing Tab */}
        <TabPanel value={selectedTab} index={1}>
          <Typography variant="h6" gutterBottom>
            API Testing & Diagnostics
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
            Test your API connections and individual endpoints to ensure everything is working correctly.
          </Typography>

          <Grid container spacing={3}>
            {/* Connection Tests */}
            <Grid item xs={12}>
              <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', mb: 3 }}>
                <Button
                  variant="outlined"
                  onClick={testApiConnection}
                  disabled={loading}
                  startIcon={<Security />}
                  size="large"
                >
                  Test All Connections
                </Button>
                <Button
                  variant="outlined"
                  onClick={() => testIndividualEndpoints('alpaca')}
                  disabled={testingEndpoints}
                  startIcon={<PlayArrow />}
                  color="primary"
                >
                  Test Alpaca Endpoints
                </Button>
                <Button
                  variant="outlined"
                  onClick={() => testIndividualEndpoints('polygon')}
                  disabled={testingEndpoints}
                  startIcon={<PlayArrow />}
                  color="secondary"
                >
                  Test Polygon Endpoints
                </Button>
              </Box>
            </Grid>

            {/* API Test Results */}
            {testResults && (
              <Grid item xs={12}>
                <Box sx={{ mb: 3 }}>
                  <Typography variant="h6" gutterBottom>
                    Test Results
                  </Typography>
                  
                  {/* Overall Status */}
                  <Alert
                    severity={testResults.status === 'success' ? 'success' : testResults.status === 'partial' ? 'warning' : 'error'}
                    sx={{ mb: 2 }}
                  >
                    <strong>Overall Status:</strong> {testResults.message}
                  </Alert>

                  {/* Individual Provider Results */}
                  <Grid container spacing={2}>
                    {testResults.results && (
                      <>
                        {/* Alpaca Results */}
                        <Grid item xs={12} md={6}>
                          <Card variant="outlined">
                            <CardContent>
                              <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                                <Typography variant="h6">Alpaca API</Typography>
                                {testResults.results.alpaca.status === 'success' ? (
                                  <CheckCircle color="success" sx={{ ml: 1 }} />
                                ) : (
                                  <Error color="error" sx={{ ml: 1 }} />
                                )}
                              </Box>
                              <Typography variant="body2" color="text.secondary">
                                {testResults.results.alpaca.message}
                              </Typography>
                              {testResults.results.alpaca.account_type && (
                                <Chip
                                  label={`${testResults.results.alpaca.account_type} trading`}
                                  size="small"
                                  color={testResults.results.alpaca.account_type === 'paper' ? 'success' : 'warning'}
                                  sx={{ mt: 1 }}
                                />
                              )}
                            </CardContent>
                          </Card>
                        </Grid>

                        {/* Polygon Results */}
                        <Grid item xs={12} md={6}>
                          <Card variant="outlined">
                            <CardContent>
                              <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                                <Typography variant="h6">Polygon API</Typography>
                                {testResults.results.polygon.status === 'success' ? (
                                  <CheckCircle color="success" sx={{ ml: 1 }} />
                                ) : (
                                  <Error color="error" sx={{ ml: 1 }} />
                                )}
                              </Box>
                              <Typography variant="body2" color="text.secondary">
                                {testResults.results.polygon.message}
                              </Typography>
                              {testResults.results.polygon.endpoints && (
                                <Box sx={{ mt: 1 }}>
                                  {testResults.results.polygon.endpoints.map((endpoint: string) => (
                                    <Chip
                                      key={endpoint}
                                      label={endpoint}
                                      size="small"
                                      variant="outlined"
                                      sx={{ mr: 0.5, mb: 0.5 }}
                                    />
                                  ))}
                                </Box>
                              )}
                            </CardContent>
                          </Card>
                        </Grid>
                      </>
                    )}

                    {/* Endpoint Test Results */}
                    {testResults.endpointTests && (
                      <>
                        {Object.entries(testResults.endpointTests).map(([provider, data]: [string, any]) => (
                          <Grid item xs={12} key={provider}>
                            <Card variant="outlined">
                              <CardContent>
                                <Typography variant="h6" gutterBottom>
                                  {provider.charAt(0).toUpperCase() + provider.slice(1)} Endpoint Tests
                                </Typography>
                                <Grid container spacing={1}>
                                  {Object.entries(data.endpoints).map(([endpoint, result]: [string, any]) => (
                                    <Grid item xs={12} sm={6} md={3} key={endpoint}>
                                      <Box
                                        sx={{
                                          p: 1,
                                          border: 1,
                                          borderColor: result.status === 'success' ? 'success.main' : 'error.main',
                                          borderRadius: 1,
                                          bgcolor: result.status === 'success' ? 'success.light' : 'error.light',
                                          opacity: 0.1
                                        }}
                                      >
                                        <Box sx={{ display: 'flex', alignItems: 'center', mb: 0.5 }}>
                                          <Typography variant="caption" fontWeight="bold">
                                            {endpoint}
                                          </Typography>
                                          {result.status === 'success' ? (
                                            <CheckCircle sx={{ fontSize: 16, ml: 0.5, color: 'success.main' }} />
                                          ) : (
                                            <Error sx={{ fontSize: 16, ml: 0.5, color: 'error.main' }} />
                                          )}
                                        </Box>
                                        <Typography variant="caption" display="block">
                                          {result.message}
                                        </Typography>
                                      </Box>
                                    </Grid>
                                  ))}
                                </Grid>
                              </CardContent>
                            </Card>
                          </Grid>
                        ))}
                      </>
                    )}
                  </Grid>
                </Box>
              </Grid>
            )}

            {/* Quick Diagnostics */}
            <Grid item xs={12}>
              <Card variant="outlined">
                <CardContent>
                  <Typography variant="h6" gutterBottom>
                    Quick Diagnostics
                  </Typography>
                  <Alert severity="info" sx={{ mb: 2 }}>
                    <strong>Testing Tips:</strong>
                    <ul style={{ margin: '8px 0', paddingLeft: '20px' }}>
                      <li>Ensure your API keys are correctly entered in the API Keys tab</li>
                      <li>For Alpaca, use paper trading for testing unless you want to use real money</li>
                      <li>Polygon requires a valid subscription for real-time data</li>
                      <li>Individual endpoint tests will show detailed connectivity for specific functions</li>
                    </ul>
                  </Alert>
                </CardContent>
              </Card>
            </Grid>
          </Grid>
        </TabPanel>

        {/* Trading Settings Tab */}
        <TabPanel value={selectedTab} index={2}>
          <Typography variant="h6" gutterBottom>
            Trading Configuration
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
            Configure your trading preferences and risk management settings.
          </Typography>

          <Grid container spacing={3}>
            <Grid item xs={12} md={6}>
              <FormControlLabel
                control={
                  <Switch
                    checked={tradingSettings.default_paper_trading}
                    onChange={(e) => setTradingSettings({ ...tradingSettings, default_paper_trading: e.target.checked })}
                  />
                }
                label="Default to Paper Trading"
              />
            </Grid>

            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                label="Max Position Size ($)"
                type="number"
                value={tradingSettings.max_position_size}
                onChange={(e) => setTradingSettings({ ...tradingSettings, max_position_size: parseFloat(e.target.value) })}
                helperText="Maximum dollar amount per position"
              />
            </Grid>

            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                label="Max Daily Loss ($)"
                type="number"
                value={tradingSettings.max_daily_loss}
                onChange={(e) => setTradingSettings({ ...tradingSettings, max_daily_loss: parseFloat(e.target.value) })}
                helperText="Maximum daily loss limit"
              />
            </Grid>

            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                label="Max Open Positions"
                type="number"
                value={tradingSettings.max_open_positions}
                onChange={(e) => setTradingSettings({ ...tradingSettings, max_open_positions: parseInt(e.target.value) })}
                helperText="Maximum number of open positions"
              />
            </Grid>

            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                label="Commission Rate"
                type="number"
                inputProps={{ step: 0.001 }}
                value={tradingSettings.commission_rate}
                onChange={(e) => setTradingSettings({ ...tradingSettings, commission_rate: parseFloat(e.target.value) })}
                helperText="Commission rate for backtesting"
              />
            </Grid>

            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                label="Slippage Rate"
                type="number"
                inputProps={{ step: 0.001 }}
                value={tradingSettings.slippage_rate}
                onChange={(e) => setTradingSettings({ ...tradingSettings, slippage_rate: parseFloat(e.target.value) })}
                helperText="Slippage rate for backtesting"
              />
            </Grid>

            <Grid item xs={12}>
              <Button
                variant="contained"
                onClick={saveTradingSettings}
                disabled={loading}
                startIcon={<Save />}
              >
                Save Trading Settings
              </Button>
            </Grid>
          </Grid>
        </TabPanel>

        {/* General Settings Tab */}
        <TabPanel value={selectedTab} index={3}>
          <Typography variant="h6" gutterBottom>
            General Configuration
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
            Configure general application preferences and features.
          </Typography>

          <Grid container spacing={3}>
            <Grid item xs={12} md={6}>
              <FormControl fullWidth>
                <InputLabel>Market Data Provider</InputLabel>
                <Select
                  value={generalSettings.market_data_provider}
                  label="Market Data Provider"
                  onChange={(e) => setGeneralSettings({ ...generalSettings, market_data_provider: e.target.value })}
                >
                  <MenuItem value="polygon">Polygon</MenuItem>
                  <MenuItem value="alpaca">Alpaca</MenuItem>
                </Select>
              </FormControl>
            </Grid>

            <Grid item xs={12} md={6}>
              <FormControlLabel
                control={
                  <Switch
                    checked={generalSettings.real_time_streaming}
                    onChange={(e) => setGeneralSettings({ ...generalSettings, real_time_streaming: e.target.checked })}
                  />
                }
                label="Real-time Streaming"
              />
            </Grid>

            <Grid item xs={12} md={6}>
              <FormControlLabel
                control={
                  <Switch
                    checked={generalSettings.auto_save_strategies}
                    onChange={(e) => setGeneralSettings({ ...generalSettings, auto_save_strategies: e.target.checked })}
                  />
                }
                label="Auto-save Strategies"
              />
            </Grid>

            <Grid item xs={12} md={6}>
              <FormControlLabel
                control={
                  <Switch
                    checked={generalSettings.notification_alerts}
                    onChange={(e) => setGeneralSettings({ ...generalSettings, notification_alerts: e.target.checked })}
                  />
                }
                label="Notification Alerts"
              />
            </Grid>

            <Grid item xs={12} md={6}>
              <FormControlLabel
                control={
                  <Switch
                    checked={generalSettings.risk_warnings}
                    onChange={(e) => setGeneralSettings({ ...generalSettings, risk_warnings: e.target.checked })}
                  />
                }
                label="Risk Warnings"
              />
            </Grid>

            <Grid item xs={12}>
              <Button
                variant="contained"
                onClick={saveGeneralSettings}
                disabled={loading}
                startIcon={<Save />}
              >
                Save General Settings
              </Button>
            </Grid>
          </Grid>
        </TabPanel>
      </Card>
    </Container>
  );
};

export default Settings;
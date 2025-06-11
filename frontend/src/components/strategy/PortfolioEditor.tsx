import React, { useState, useEffect } from 'react';
import {
  Box,
  Paper,
  Typography,
  TextField,
  Slider,
  Switch,
  FormControlLabel,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Button,
  Grid,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Alert,
  Divider,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  List,
  ListItem,
  ListItemText,
  ListItemSecondaryAction,
  IconButton,
  Chip,
} from '@mui/material';
import {
  ExpandMore as ExpandMoreIcon,
  TrendingUp as TrendingUpIcon,
  Info as InfoIcon,
  Add as AddIcon,
  Delete as DeleteIcon,
} from '@mui/icons-material';
import { useSelector, useDispatch } from 'react-redux';
import { RootState } from '../../store/store';
import {
  closePortfolioEditor,
  updatePortfolioConfig,
  enablePortfolioStrategy,
  disablePortfolioStrategy,
  PortfolioStrategy,
} from '../../store/slices/strategySlice';

const REBALANCE_FREQUENCIES = [
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
];

const DEFAULT_SECTORS = [
  'Technology',
  'Healthcare',
  'Financial Services',
  'Consumer Cyclical',
  'Communication Services',
  'Industrials',
  'Consumer Defensive',
  'Energy',
  'Utilities',
  'Real Estate',
  'Basic Materials',
];

const PortfolioEditor: React.FC = () => {
  const dispatch = useDispatch();
  const state = useSelector((state: RootState) => state.strategy);
  const portfolioEditor = (state as any).portfolioEditor || { isOpen: false };
  const currentStrategy = state.currentStrategy;

  const [isEnabled, setIsEnabled] = useState(false);
  const [maxConcurrentPositions, setMaxConcurrentPositions] = useState(5);
  const [correlationThreshold, setCorrelationThreshold] = useState(0.7);
  const [sectorLimits, setSectorLimits] = useState<Record<string, number>>({});
  const [riskBudget, setRiskBudget] = useState(10);
  const [rebalanceFrequency, setRebalanceFrequency] = useState<'daily' | 'weekly' | 'monthly'>('weekly');
  const [showInfo, setShowInfo] = useState(false);
  const [newSectorName, setNewSectorName] = useState('');

  useEffect(() => {
    if (currentStrategy?.portfolioConfig) {
      setIsEnabled(true);
      setMaxConcurrentPositions(currentStrategy.portfolioConfig.maxConcurrentPositions);
      setCorrelationThreshold(currentStrategy.portfolioConfig.correlationThreshold);
      setSectorLimits(currentStrategy.portfolioConfig.sectorLimits);
      setRiskBudget(currentStrategy.portfolioConfig.riskBudget);
      setRebalanceFrequency(currentStrategy.portfolioConfig.rebalanceFrequency);
    } else {
      setIsEnabled(false);
      // Reset to defaults
      setMaxConcurrentPositions(5);
      setCorrelationThreshold(0.7);
      setSectorLimits({});
      setRiskBudget(10);
      setRebalanceFrequency('weekly');
    }
  }, [currentStrategy]);

  const handleClose = () => {
    dispatch(closePortfolioEditor());
  };

  const handleSave = () => {
    if (isEnabled) {
      const config: Partial<PortfolioStrategy> = {
        maxConcurrentPositions,
        correlationThreshold,
        sectorLimits,
        riskBudget,
        rebalanceFrequency,
      };
      
      if (!currentStrategy?.portfolioConfig) {
        dispatch(enablePortfolioStrategy());
      }
      dispatch(updatePortfolioConfig(config));
    } else {
      dispatch(disablePortfolioStrategy());
    }
    handleClose();
  };

  const handleAddSectorLimit = (sectorName: string, limit: number = 25) => {
    setSectorLimits(prev => ({
      ...prev,
      [sectorName]: limit
    }));
  };

  const handleRemoveSectorLimit = (sectorName: string) => {
    setSectorLimits(prev => {
      const newLimits = { ...prev };
      delete newLimits[sectorName];
      return newLimits;
    });
  };

  const handleSectorLimitChange = (sectorName: string, value: number) => {
    setSectorLimits(prev => ({
      ...prev,
      [sectorName]: value
    }));
  };

  const availableSectors = DEFAULT_SECTORS.filter(sector => !(sector in sectorLimits));

  return (
    <Dialog
      open={portfolioEditor.isOpen}
      onClose={handleClose}
      maxWidth="md"
      fullWidth
      PaperProps={{ sx: { height: '85vh' } }}
    >
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <TrendingUpIcon />
        <Typography variant="h6">Portfolio Strategy Configuration</Typography>
        <Button
          size="small"
          startIcon={<InfoIcon />}
          onClick={() => setShowInfo(!showInfo)}
        >
          Info
        </Button>
      </DialogTitle>

      <DialogContent sx={{ overflow: 'auto' }}>
        {showInfo && (
          <Alert severity="info" sx={{ mb: 2 }}>
            <Typography variant="body2">
              Portfolio-level strategies help manage risk across multiple positions:
              <br />• <strong>Position Limits:</strong> Maximum concurrent positions
              <br />• <strong>Correlation:</strong> Avoid highly correlated positions
              <br />• <strong>Sector Limits:</strong> Diversification across sectors
              <br />• <strong>Risk Budget:</strong> Maximum portfolio risk exposure
              <br />• <strong>Rebalancing:</strong> How often to adjust positions
            </Typography>
          </Alert>
        )}

        <FormControlLabel
          control={
            <Switch
              checked={isEnabled}
              onChange={(e) => setIsEnabled(e.target.checked)}
            />
          }
          label="Enable Portfolio Strategy Management"
          sx={{ mb: 3 }}
        />

        {isEnabled && (
          <Box>
            {/* Basic Settings */}
            <Paper sx={{ p: 2, mb: 3 }}>
              <Typography variant="h6" gutterBottom>
                Basic Portfolio Settings
              </Typography>
              
              <Grid container spacing={3}>
                <Grid item xs={12} md={6}>
                  <Typography gutterBottom>
                    Maximum Concurrent Positions: {maxConcurrentPositions}
                  </Typography>
                  <Slider
                    value={maxConcurrentPositions}
                    onChange={(_, value) => setMaxConcurrentPositions(value as number)}
                    min={1}
                    max={20}
                    step={1}
                    marks={[
                      { value: 1, label: '1' },
                      { value: 5, label: '5' },
                      { value: 10, label: '10' },
                      { value: 20, label: '20' },
                    ]}
                  />
                </Grid>

                <Grid item xs={12} md={6}>
                  <Typography gutterBottom>
                    Risk Budget: {riskBudget}%
                  </Typography>
                  <Slider
                    value={riskBudget}
                    onChange={(_, value) => setRiskBudget(value as number)}
                    min={1}
                    max={50}
                    step={1}
                    marks={[
                      { value: 1, label: '1%' },
                      { value: 10, label: '10%' },
                      { value: 25, label: '25%' },
                      { value: 50, label: '50%' },
                    ]}
                  />
                  <Typography variant="caption" color="textSecondary">
                    Maximum portfolio risk exposure
                  </Typography>
                </Grid>

                <Grid item xs={12} md={6}>
                  <Typography gutterBottom>
                    Correlation Threshold: {correlationThreshold.toFixed(2)}
                  </Typography>
                  <Slider
                    value={correlationThreshold}
                    onChange={(_, value) => setCorrelationThreshold(value as number)}
                    min={0}
                    max={1}
                    step={0.05}
                    marks={[
                      { value: 0, label: '0' },
                      { value: 0.5, label: '0.5' },
                      { value: 0.7, label: '0.7' },
                      { value: 1, label: '1' },
                    ]}
                  />
                  <Typography variant="caption" color="textSecondary">
                    Avoid positions with correlation above this threshold
                  </Typography>
                </Grid>

                <Grid item xs={12} md={6}>
                  <FormControl fullWidth>
                    <InputLabel>Rebalance Frequency</InputLabel>
                    <Select
                      value={rebalanceFrequency}
                      onChange={(e) => setRebalanceFrequency(e.target.value as 'daily' | 'weekly' | 'monthly')}
                      label="Rebalance Frequency"
                    >
                      {REBALANCE_FREQUENCIES.map((freq) => (
                        <MenuItem key={freq.value} value={freq.value}>
                          {freq.label}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                </Grid>
              </Grid>
            </Paper>

            {/* Sector Limits */}
            <Accordion>
              <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                <Typography variant="h6">Sector Diversification Limits</Typography>
              </AccordionSummary>
              <AccordionDetails>
                <Typography variant="body2" color="textSecondary" sx={{ mb: 2 }}>
                  Set maximum allocation percentages for different sectors
                </Typography>

                {/* Current Sector Limits */}
                <List>
                  {Object.entries(sectorLimits).map(([sector, limit]) => (
                    <ListItem key={sector} divider>
                      <ListItemText
                        primary={sector}
                        secondary={`Maximum ${limit}% allocation`}
                      />
                      <ListItemSecondaryAction sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                        <TextField
                          type="number"
                          size="small"
                          value={limit}
                          onChange={(e) => handleSectorLimitChange(sector, Number(e.target.value))}
                          InputProps={{
                            endAdornment: '%',
                          }}
                          sx={{ width: 80 }}
                        />
                        <IconButton
                          edge="end"
                          onClick={() => handleRemoveSectorLimit(sector)}
                        >
                          <DeleteIcon />
                        </IconButton>
                      </ListItemSecondaryAction>
                    </ListItem>
                  ))}
                </List>

                {/* Add New Sector Limit */}
                {availableSectors.length > 0 && (
                  <Box sx={{ mt: 2 }}>
                    <Typography variant="subtitle2" gutterBottom>
                      Add Sector Limit:
                    </Typography>
                    <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                      {availableSectors.map((sector) => (
                        <Chip
                          key={sector}
                          label={sector}
                          onClick={() => handleAddSectorLimit(sector)}
                          variant="outlined"
                          clickable
                          icon={<AddIcon />}
                        />
                      ))}
                    </Box>
                  </Box>
                )}

                {/* Custom Sector */}
                <Divider sx={{ my: 2 }} />
                <Box sx={{ display: 'flex', gap: 2, alignItems: 'end' }}>
                  <TextField
                    label="Custom Sector"
                    value={newSectorName}
                    onChange={(e) => setNewSectorName(e.target.value)}
                    size="small"
                  />
                  <Button
                    variant="outlined"
                    onClick={() => {
                      if (newSectorName.trim()) {
                        handleAddSectorLimit(newSectorName.trim());
                        setNewSectorName('');
                      }
                    }}
                    disabled={!newSectorName.trim()}
                  >
                    Add
                  </Button>
                </Box>
              </AccordionDetails>
            </Accordion>

            {/* Configuration Summary */}
            <Paper sx={{ p: 2, mt: 3, bgcolor: 'background.default' }}>
              <Typography variant="subtitle2" gutterBottom>
                Portfolio Configuration Summary:
              </Typography>
              <Typography variant="body2">
                • Max Positions: <strong>{maxConcurrentPositions}</strong>
              </Typography>
              <Typography variant="body2">
                • Risk Budget: <strong>{riskBudget}%</strong>
              </Typography>
              <Typography variant="body2">
                • Correlation Limit: <strong>{correlationThreshold.toFixed(2)}</strong>
              </Typography>
              <Typography variant="body2">
                • Rebalance: <strong>{rebalanceFrequency}</strong>
              </Typography>
              <Typography variant="body2">
                • Sector Limits: <strong>{Object.keys(sectorLimits).length} configured</strong>
              </Typography>
            </Paper>
          </Box>
        )}
      </DialogContent>

      <DialogActions>
        <Button onClick={handleClose}>
          Cancel
        </Button>
        <Button
          variant="contained"
          onClick={handleSave}
        >
          Save Configuration
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default PortfolioEditor;
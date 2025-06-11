import React, { useState } from 'react';
import {
  Box,
  Paper,
  Typography,
  Button,
  Grid,
  Tabs,
  Tab,
  IconButton,
  Tooltip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Alert,
  Menu,
  MenuItem,
} from '@mui/material';
import {
  Add as AddIcon,
  Save as SaveIcon,
  Close as CloseIcon,
  PlayArrow as PlayIcon,
  Stop as StopIcon,
  Delete as DeleteIcon,
  Code as CodeIcon,
  Timeline as TimelineIcon,
  TrendingUp as TrendingUpIcon,
  LibraryBooks as LibraryBooksIcon,
  ExpandMore as ExpandMoreIcon,
} from '@mui/icons-material';
import { useSelector, useDispatch } from 'react-redux';
import { RootState } from '../../store/store';
import { strategyActions } from '../../store/store';

import ConditionBuilder from './ConditionBuilder';
import RiskManagementPanel from './RiskManagementPanel';
import StrategyBasics from './StrategyBasics';
import ScriptEditor from './ScriptEditor';
import MultiTimeframeEditor from './MultiTimeframeEditor';
import PortfolioEditor from './PortfolioEditor';
import TemplateLibrary from './TemplateLibrary';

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
      id={`strategy-tabpanel-${index}`}
      aria-labelledby={`strategy-tab-${index}`}
      {...other}
    >
      {value === index && <Box sx={{ p: 3 }}>{children}</Box>}
    </div>
  );
}

const StrategyBuilder: React.FC = () => {
  const dispatch = useDispatch();
  const state = useSelector((state: RootState) => state.strategy);
  const { currentStrategy, isBuilderOpen } = state;
  
  const [activeTab, setActiveTab] = useState(0);
  const [newStrategyDialogOpen, setNewStrategyDialogOpen] = useState(false);
  const [newStrategyName, setNewStrategyName] = useState('');
  const [newStrategyDescription, setNewStrategyDescription] = useState('');
  const [templateLibraryOpen, setTemplateLibraryOpen] = useState(false);
  const [advancedMenuAnchor, setAdvancedMenuAnchor] = useState<null | HTMLElement>(null);

  const handleTabChange = (event: React.SyntheticEvent, newValue: number) => {
    setActiveTab(newValue);
  };

  const handleClose = () => {
    dispatch(strategyActions.closeStrategyBuilder());
  };

  const handleCreateNewStrategy = () => {
    if (newStrategyName.trim()) {
      dispatch(strategyActions.createNewStrategy({
        name: newStrategyName.trim(),
        description: newStrategyDescription.trim()
      }));
      setNewStrategyDialogOpen(false);
      setNewStrategyName('');
      setNewStrategyDescription('');
      setActiveTab(0);
    }
  };

  const handleSaveStrategy = () => {
    if (currentStrategy) {
      dispatch(strategyActions.saveStrategy());
    }
  };

  const handleDeleteStrategy = () => {
    if (currentStrategy) {
      dispatch(strategyActions.deleteStrategy(currentStrategy.id));
    }
  };

  const handleToggleActive = () => {
    if (currentStrategy) {
      dispatch(strategyActions.toggleStrategyActive(currentStrategy.id));
    }
  };

  const handleOpenScriptEditor = () => {
    dispatch(strategyActions.openScriptEditor(null));
    setAdvancedMenuAnchor(null);
  };

  const handleOpenMultiTimeframe = () => {
    dispatch(strategyActions.openMultiTimeframeEditor());
    setAdvancedMenuAnchor(null);
  };

  const handleOpenPortfolio = () => {
    dispatch(strategyActions.openPortfolioEditor());
    setAdvancedMenuAnchor(null);
  };

  const handleOpenTemplateLibrary = () => {
    setTemplateLibraryOpen(true);
    setAdvancedMenuAnchor(null);
  };

  if (!isBuilderOpen) {
    return null;
  }

  return (
    <Dialog
      open={isBuilderOpen}
      onClose={handleClose}
      maxWidth="xl"
      fullWidth
      PaperProps={{
        sx: { height: '90vh', maxHeight: '90vh' }
      }}
    >
      <DialogTitle sx={{ m: 0, p: 2, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Typography variant="h6">
          Strategy Builder {currentStrategy ? `- ${currentStrategy.name}` : ''}
        </Typography>
        <Box sx={{ display: 'flex', gap: 1 }}>
          {!currentStrategy && (
            <>
              <Button
                variant="contained"
                color="primary"
                startIcon={<AddIcon />}
                onClick={() => setNewStrategyDialogOpen(true)}
              >
                New Strategy
              </Button>
              <Button
                variant="outlined"
                startIcon={<LibraryBooksIcon />}
                onClick={handleOpenTemplateLibrary}
              >
                Templates
              </Button>
            </>
          )}
          {currentStrategy && (
            <>
              <Tooltip title="Save Strategy">
                <IconButton onClick={handleSaveStrategy} color="primary">
                  <SaveIcon />
                </IconButton>
              </Tooltip>
              <Tooltip title={currentStrategy.isActive ? "Deactivate Strategy" : "Activate Strategy"}>
                <IconButton
                  onClick={handleToggleActive}
                  color={currentStrategy.isActive ? "error" : "success"}
                >
                  {currentStrategy.isActive ? <StopIcon /> : <PlayIcon />}
                </IconButton>
              </Tooltip>
              <Button
                variant="outlined"
                size="small"
                endIcon={<ExpandMoreIcon />}
                onClick={(e) => setAdvancedMenuAnchor(e.currentTarget)}
              >
                Advanced
              </Button>
              <Tooltip title="Delete Strategy">
                <IconButton onClick={handleDeleteStrategy} color="error">
                  <DeleteIcon />
                </IconButton>
              </Tooltip>
            </>
          )}
          <IconButton onClick={handleClose}>
            <CloseIcon />
          </IconButton>
        </Box>
      </DialogTitle>

      <DialogContent sx={{ p: 0, overflow: 'hidden' }}>
        {!currentStrategy ? (
          <Box sx={{ p: 3, textAlign: 'center', mt: 4 }}>
            <Typography variant="h5" color="textSecondary" gutterBottom>
              Welcome to Strategy Builder
            </Typography>
            <Typography variant="body1" color="textSecondary" paragraph>
              Create your first automated trading strategy with our visual drag-and-drop interface.
            </Typography>
            <Button
              variant="contained"
              color="primary"
              size="large"
              startIcon={<AddIcon />}
              onClick={() => setNewStrategyDialogOpen(true)}
              sx={{ mt: 2 }}
            >
              Create New Strategy
            </Button>
          </Box>
        ) : (
          <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
            <Box sx={{ borderBottom: 1, borderColor: 'divider' }}>
              <Tabs
                value={activeTab}
                onChange={handleTabChange}
                aria-label="strategy builder tabs"
                variant="scrollable"
                scrollButtons="auto"
              >
                <Tab label="Strategy Basics" />
                <Tab label="Buy Conditions" />
                <Tab label="Sell Conditions" />
                <Tab label="Risk Management" />
                <Tab
                  label="Custom Scripts"
                  icon={<CodeIcon />}
                  iconPosition="start"
                />
                <Tab
                  label="Multi-Timeframe"
                  icon={<TimelineIcon />}
                  iconPosition="start"
                />
                <Tab
                  label="Portfolio"
                  icon={<TrendingUpIcon />}
                  iconPosition="start"
                />
              </Tabs>
            </Box>

            <Box sx={{ flex: 1, overflow: 'auto' }}>
              <TabPanel value={activeTab} index={0}>
                <StrategyBasics />
              </TabPanel>
              
              <TabPanel value={activeTab} index={1}>
                <ConditionBuilder conditionType="buy" />
              </TabPanel>
              
              <TabPanel value={activeTab} index={2}>
                <ConditionBuilder conditionType="sell" />
              </TabPanel>
              
              <TabPanel value={activeTab} index={3}>
                <RiskManagementPanel />
              </TabPanel>

              <TabPanel value={activeTab} index={4}>
                <CustomScriptsPanel />
              </TabPanel>

              <TabPanel value={activeTab} index={5}>
                <MultiTimeframePanel />
              </TabPanel>

              <TabPanel value={activeTab} index={6}>
                <PortfolioPanel />
              </TabPanel>
            </Box>

            {currentStrategy.isActive && (
              <Alert severity="success" sx={{ m: 2 }}>
                Strategy is currently active and running in paper trading mode.
              </Alert>
            )}
          </Box>
        )}
      </DialogContent>

      {/* New Strategy Dialog */}
      <Dialog
        open={newStrategyDialogOpen}
        onClose={() => setNewStrategyDialogOpen(false)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>Create New Strategy</DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            margin="dense"
            label="Strategy Name"
            fullWidth
            variant="outlined"
            value={newStrategyName}
            onChange={(e) => setNewStrategyName(e.target.value)}
            sx={{ mb: 2 }}
          />
          <TextField
            margin="dense"
            label="Description (optional)"
            fullWidth
            multiline
            rows={3}
            variant="outlined"
            value={newStrategyDescription}
            onChange={(e) => setNewStrategyDescription(e.target.value)}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setNewStrategyDialogOpen(false)}>Cancel</Button>
          <Button 
            onClick={handleCreateNewStrategy} 
            variant="contained" 
            disabled={!newStrategyName.trim()}
          >
            Create Strategy
          </Button>
        </DialogActions>
      </Dialog>

      {/* Advanced Features Menu */}
      <Menu
        anchorEl={advancedMenuAnchor}
        open={Boolean(advancedMenuAnchor)}
        onClose={() => setAdvancedMenuAnchor(null)}
      >
        <MenuItem onClick={handleOpenScriptEditor}>
          <CodeIcon sx={{ mr: 1 }} />
          Custom Scripts
        </MenuItem>
        <MenuItem onClick={handleOpenMultiTimeframe}>
          <TimelineIcon sx={{ mr: 1 }} />
          Multi-Timeframe
        </MenuItem>
        <MenuItem onClick={handleOpenPortfolio}>
          <TrendingUpIcon sx={{ mr: 1 }} />
          Portfolio Strategy
        </MenuItem>
        <MenuItem onClick={handleOpenTemplateLibrary}>
          <LibraryBooksIcon sx={{ mr: 1 }} />
          Template Library
        </MenuItem>
      </Menu>

      {/* Advanced Feature Components */}
      <ScriptEditor />
      <MultiTimeframeEditor />
      <PortfolioEditor />
      <TemplateLibrary
        open={templateLibraryOpen}
        onClose={() => setTemplateLibraryOpen(false)}
      />
    </Dialog>
  );
};

// Panel Components for Advanced Features
const CustomScriptsPanel: React.FC = () => {
  const dispatch = useDispatch();
  const state = useSelector((state: RootState) => state.strategy);
  const currentStrategy = state.currentStrategy;
  const customScripts = currentStrategy?.customScripts || [];

  const handleAddScript = () => {
    dispatch(strategyActions.openScriptEditor(null));
  };

  const handleEditScript = (script: any) => {
    dispatch(strategyActions.openScriptEditor(script));
  };

  const handleToggleScript = (scriptId: string) => {
    dispatch(strategyActions.toggleScriptEnabled(scriptId));
  };

  const handleDeleteScript = (scriptId: string) => {
    dispatch(strategyActions.removeCustomScript(scriptId));
  };

  return (
    <Box>
      <Typography variant="h6" gutterBottom>
        Custom Scripts
      </Typography>
      <Typography variant="body2" color="textSecondary" paragraph>
        Add custom Python-like scripts to enhance your strategy with advanced logic.
      </Typography>

      <Button
        variant="contained"
        startIcon={<AddIcon />}
        onClick={handleAddScript}
        sx={{ mb: 3 }}
      >
        Add Custom Script
      </Button>

      {customScripts.length === 0 ? (
        <Paper sx={{ p: 3, textAlign: 'center' }}>
          <CodeIcon sx={{ fontSize: 48, color: 'text.secondary', mb: 1 }} />
          <Typography variant="body1" color="textSecondary">
            No custom scripts yet. Add your first script to enhance your strategy.
          </Typography>
        </Paper>
      ) : (
        <Grid container spacing={2}>
          {customScripts.map((script: any) => (
            <Grid item xs={12} md={6} key={script.id}>
              <Paper sx={{ p: 2 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                  <Typography variant="h6">{script.name}</Typography>
                  <Box>
                    <IconButton onClick={() => handleToggleScript(script.id)} size="small">
                      {script.enabled ? <PlayIcon color="success" /> : <StopIcon color="error" />}
                    </IconButton>
                    <IconButton onClick={() => handleEditScript(script)} size="small">
                      <CodeIcon />
                    </IconButton>
                    <IconButton onClick={() => handleDeleteScript(script.id)} size="small" color="error">
                      <DeleteIcon />
                    </IconButton>
                  </Box>
                </Box>
                <Typography variant="body2" color="textSecondary" sx={{ mb: 1 }}>
                  Language: {script.language}
                </Typography>
                <Typography variant="body2" color={script.enabled ? 'success.main' : 'error.main'}>
                  Status: {script.enabled ? 'Enabled' : 'Disabled'}
                </Typography>
              </Paper>
            </Grid>
          ))}
        </Grid>
      )}
    </Box>
  );
};

const MultiTimeframePanel: React.FC = () => {
  const dispatch = useDispatch();
  const state = useSelector((state: RootState) => state.strategy);
  const currentStrategy = state.currentStrategy;
  const multiTimeframe = currentStrategy?.multiTimeframe;

  const handleConfigure = () => {
    dispatch(strategyActions.openMultiTimeframeEditor());
  };

  const handleDisable = () => {
    dispatch(strategyActions.disableMultiTimeframe());
  };

  return (
    <Box>
      <Typography variant="h6" gutterBottom>
        Multi-Timeframe Analysis
      </Typography>
      <Typography variant="body2" color="textSecondary" paragraph>
        Improve signal quality by analyzing multiple timeframes for trend confirmation.
      </Typography>

      {!multiTimeframe ? (
        <Paper sx={{ p: 3, textAlign: 'center' }}>
          <TimelineIcon sx={{ fontSize: 48, color: 'text.secondary', mb: 1 }} />
          <Typography variant="body1" color="textSecondary" gutterBottom>
            Multi-timeframe analysis is not configured
          </Typography>
          <Button
            variant="contained"
            onClick={handleConfigure}
            startIcon={<TimelineIcon />}
          >
            Configure Multi-Timeframe
          </Button>
        </Paper>
      ) : (
        <Paper sx={{ p: 3 }}>
          <Typography variant="h6" gutterBottom>
            Current Configuration
          </Typography>
          <Grid container spacing={2}>
            <Grid item xs={6}>
              <Typography variant="subtitle2">Primary Timeframe</Typography>
              <Typography variant="body2">{multiTimeframe.primary}</Typography>
            </Grid>
            <Grid item xs={6}>
              <Typography variant="subtitle2">Secondary Timeframes</Typography>
              <Typography variant="body2">{multiTimeframe.secondary.join(', ')}</Typography>
            </Grid>
            <Grid item xs={6}>
              <Typography variant="subtitle2">Alignment Strategy</Typography>
              <Typography variant="body2">{multiTimeframe.alignment}</Typography>
            </Grid>
            <Grid item xs={6}>
              <Typography variant="subtitle2">Lookback Period</Typography>
              <Typography variant="body2">{multiTimeframe.lookback} periods</Typography>
            </Grid>
          </Grid>
          <Box sx={{ mt: 3, display: 'flex', gap: 2 }}>
            <Button variant="contained" onClick={handleConfigure}>
              Reconfigure
            </Button>
            <Button variant="outlined" color="error" onClick={handleDisable}>
              Disable
            </Button>
          </Box>
        </Paper>
      )}
    </Box>
  );
};

const PortfolioPanel: React.FC = () => {
  const dispatch = useDispatch();
  const state = useSelector((state: RootState) => state.strategy);
  const currentStrategy = state.currentStrategy;
  const portfolioConfig = currentStrategy?.portfolioConfig;

  const handleConfigure = () => {
    dispatch(strategyActions.openPortfolioEditor());
  };

  const handleDisable = () => {
    dispatch(strategyActions.disablePortfolioStrategy());
  };

  return (
    <Box>
      <Typography variant="h6" gutterBottom>
        Portfolio Strategy Management
      </Typography>
      <Typography variant="body2" color="textSecondary" paragraph>
        Manage risk and diversification across multiple positions and sectors.
      </Typography>

      {!portfolioConfig ? (
        <Paper sx={{ p: 3, textAlign: 'center' }}>
          <TrendingUpIcon sx={{ fontSize: 48, color: 'text.secondary', mb: 1 }} />
          <Typography variant="body1" color="textSecondary" gutterBottom>
            Portfolio strategy management is not configured
          </Typography>
          <Button
            variant="contained"
            onClick={handleConfigure}
            startIcon={<TrendingUpIcon />}
          >
            Configure Portfolio Strategy
          </Button>
        </Paper>
      ) : (
        <Paper sx={{ p: 3 }}>
          <Typography variant="h6" gutterBottom>
            Current Configuration
          </Typography>
          <Grid container spacing={2}>
            <Grid item xs={6}>
              <Typography variant="subtitle2">Max Concurrent Positions</Typography>
              <Typography variant="body2">{portfolioConfig.maxConcurrentPositions}</Typography>
            </Grid>
            <Grid item xs={6}>
              <Typography variant="subtitle2">Risk Budget</Typography>
              <Typography variant="body2">{portfolioConfig.riskBudget}%</Typography>
            </Grid>
            <Grid item xs={6}>
              <Typography variant="subtitle2">Correlation Threshold</Typography>
              <Typography variant="body2">{portfolioConfig.correlationThreshold}</Typography>
            </Grid>
            <Grid item xs={6}>
              <Typography variant="subtitle2">Rebalance Frequency</Typography>
              <Typography variant="body2">{portfolioConfig.rebalanceFrequency}</Typography>
            </Grid>
            <Grid item xs={12}>
              <Typography variant="subtitle2">Sector Limits</Typography>
              <Typography variant="body2">
                {Object.keys(portfolioConfig.sectorLimits).length} sectors configured
              </Typography>
            </Grid>
          </Grid>
          <Box sx={{ mt: 3, display: 'flex', gap: 2 }}>
            <Button variant="contained" onClick={handleConfigure}>
              Reconfigure
            </Button>
            <Button variant="outlined" color="error" onClick={handleDisable}>
              Disable
            </Button>
          </Box>
        </Paper>
      )}
    </Box>
  );
};

export default StrategyBuilder;
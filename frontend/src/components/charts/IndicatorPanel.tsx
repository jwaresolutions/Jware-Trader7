import React, { useState, useCallback } from 'react';
import {
  Box,
  Paper,
  Typography,
  Switch,
  FormControlLabel,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  Slider,
  TextField,
  Button,
  Chip,
  Grid,
  Divider,
  IconButton,
  Tooltip
} from '@mui/material';
import {
  ExpandMore,
  Settings,
  Close,
  Refresh
} from '@mui/icons-material';
import { IndicatorConfig } from '../../services/technicalIndicators';

export interface IndicatorSettings {
  enabled: boolean;
  config: IndicatorConfig;
  color?: string;
  lineWidth?: number;
}

export interface AllIndicatorSettings {
  sma20: IndicatorSettings;
  sma50: IndicatorSettings;
  ema12: IndicatorSettings;
  ema26: IndicatorSettings;
  rsi: IndicatorSettings;
  macd: IndicatorSettings;
  bollingerBands: IndicatorSettings;
  stochastic: IndicatorSettings;
  atr: IndicatorSettings;
  obv: IndicatorSettings;
}

interface IndicatorPanelProps {
  indicators: AllIndicatorSettings;
  onIndicatorChange: (indicatorKey: keyof AllIndicatorSettings, settings: IndicatorSettings) => void;
  onApplyChanges: () => void;
  onClose: () => void;
  onResetAll: () => void;
}

const defaultColors = {
  sma20: '#2196f3',
  sma50: '#ff9800',
  ema12: '#4caf50',
  ema26: '#f44336',
  rsi: '#9c27b0',
  macd: '#00bcd4',
  bollingerBands: '#795548',
  stochastic: '#e91e63',
  atr: '#607d8b',
  obv: '#3f51b5'
};

const indicatorDescriptions = {
  sma20: 'Simple Moving Average (20 periods)',
  sma50: 'Simple Moving Average (50 periods)',
  ema12: 'Exponential Moving Average (12 periods)',
  ema26: 'Exponential Moving Average (26 periods)',
  rsi: 'Relative Strength Index',
  macd: 'Moving Average Convergence Divergence',
  bollingerBands: 'Bollinger Bands',
  stochastic: 'Stochastic Oscillator',
  atr: 'Average True Range',
  obv: 'On Balance Volume'
};

const IndicatorPanel: React.FC<IndicatorPanelProps> = ({
  indicators,
  onIndicatorChange,
  onApplyChanges,
  onClose,
  onResetAll
}) => {
  const [expandedPanels, setExpandedPanels] = useState<string[]>([]);

  const handlePanelToggle = useCallback((panelId: string) => {
    setExpandedPanels(prev => 
      prev.includes(panelId) 
        ? prev.filter(id => id !== panelId)
        : [...prev, panelId]
    );
  }, []);

  const handleIndicatorToggle = useCallback((
    indicatorKey: keyof AllIndicatorSettings
  ) => {
    const currentSettings = indicators[indicatorKey];
    onIndicatorChange(indicatorKey, {
      ...currentSettings,
      enabled: !currentSettings.enabled
    });
  }, [indicators, onIndicatorChange]);

  const handleConfigChange = useCallback((
    indicatorKey: keyof AllIndicatorSettings,
    configKey: string,
    value: number
  ) => {
    const currentSettings = indicators[indicatorKey];
    onIndicatorChange(indicatorKey, {
      ...currentSettings,
      config: {
        ...currentSettings.config,
        [configKey]: value
      }
    });
  }, [indicators, onIndicatorChange]);

  const handleColorChange = useCallback((
    indicatorKey: keyof AllIndicatorSettings,
    color: string
  ) => {
    const currentSettings = indicators[indicatorKey];
    onIndicatorChange(indicatorKey, {
      ...currentSettings,
      color
    });
  }, [indicators, onIndicatorChange]);

  const renderIndicatorControls = (
    indicatorKey: keyof AllIndicatorSettings,
    settings: IndicatorSettings
  ) => {
    const config = settings.config;
    
    switch (indicatorKey) {
      case 'sma20':
      case 'sma50':
        return (
          <Box>
            <Typography variant="body2" gutterBottom>Period</Typography>
            <Slider
              value={config.period || 20}
              onChange={(_, value) => handleConfigChange(indicatorKey, 'period', value as number)}
              min={5}
              max={200}
              step={1}
              valueLabelDisplay="auto"
            />
          </Box>
        );
      
      case 'ema12':
      case 'ema26':
        return (
          <Box>
            <Typography variant="body2" gutterBottom>Period</Typography>
            <Slider
              value={config.period || 12}
              onChange={(_, value) => handleConfigChange(indicatorKey, 'period', value as number)}
              min={5}
              max={100}
              step={1}
              valueLabelDisplay="auto"
            />
          </Box>
        );
      
      case 'rsi':
        return (
          <Box>
            <Typography variant="body2" gutterBottom>Period</Typography>
            <Slider
              value={config.period || 14}
              onChange={(_, value) => handleConfigChange(indicatorKey, 'period', value as number)}
              min={5}
              max={50}
              step={1}
              valueLabelDisplay="auto"
            />
          </Box>
        );
      
      case 'macd':
        return (
          <Grid container spacing={2}>
            <Grid item xs={4}>
              <Typography variant="body2" gutterBottom>Fast Period</Typography>
              <Slider
                value={config.fastPeriod || 12}
                onChange={(_, value) => handleConfigChange(indicatorKey, 'fastPeriod', value as number)}
                min={5}
                max={50}
                step={1}
                valueLabelDisplay="auto"
              />
            </Grid>
            <Grid item xs={4}>
              <Typography variant="body2" gutterBottom>Slow Period</Typography>
              <Slider
                value={config.slowPeriod || 26}
                onChange={(_, value) => handleConfigChange(indicatorKey, 'slowPeriod', value as number)}
                min={10}
                max={100}
                step={1}
                valueLabelDisplay="auto"
              />
            </Grid>
            <Grid item xs={4}>
              <Typography variant="body2" gutterBottom>Signal Period</Typography>
              <Slider
                value={config.signalPeriod || 9}
                onChange={(_, value) => handleConfigChange(indicatorKey, 'signalPeriod', value as number)}
                min={5}
                max={50}
                step={1}
                valueLabelDisplay="auto"
              />
            </Grid>
          </Grid>
        );
      
      case 'bollingerBands':
        return (
          <Grid container spacing={2}>
            <Grid item xs={6}>
              <Typography variant="body2" gutterBottom>Period</Typography>
              <Slider
                value={config.period || 20}
                onChange={(_, value) => handleConfigChange(indicatorKey, 'period', value as number)}
                min={5}
                max={100}
                step={1}
                valueLabelDisplay="auto"
              />
            </Grid>
            <Grid item xs={6}>
              <Typography variant="body2" gutterBottom>Standard Deviation</Typography>
              <Slider
                value={config.stdDev || 2}
                onChange={(_, value) => handleConfigChange(indicatorKey, 'stdDev', value as number)}
                min={1}
                max={4}
                step={0.1}
                valueLabelDisplay="auto"
              />
            </Grid>
          </Grid>
        );
      
      case 'stochastic':
        return (
          <Grid container spacing={2}>
            <Grid item xs={6}>
              <Typography variant="body2" gutterBottom>K Period</Typography>
              <Slider
                value={config.kPeriod || 14}
                onChange={(_, value) => handleConfigChange(indicatorKey, 'kPeriod', value as number)}
                min={5}
                max={50}
                step={1}
                valueLabelDisplay="auto"
              />
            </Grid>
            <Grid item xs={6}>
              <Typography variant="body2" gutterBottom>D Period</Typography>
              <Slider
                value={config.dPeriod || 3}
                onChange={(_, value) => handleConfigChange(indicatorKey, 'dPeriod', value as number)}
                min={1}
                max={20}
                step={1}
                valueLabelDisplay="auto"
              />
            </Grid>
          </Grid>
        );
      
      case 'atr':
        return (
          <Box>
            <Typography variant="body2" gutterBottom>Period</Typography>
            <Slider
              value={config.period || 14}
              onChange={(_, value) => handleConfigChange(indicatorKey, 'period', value as number)}
              min={5}
              max={50}
              step={1}
              valueLabelDisplay="auto"
            />
          </Box>
        );
      
      default:
        return null;
    }
  };

  const enabledCount = Object.values(indicators).filter(indicator => indicator.enabled).length;

  return (
    <Paper
      sx={{
        position: 'absolute',
        top: 16,
        right: 16,
        width: 400,
        maxHeight: '80vh',
        overflow: 'auto',
        zIndex: 1000,
        p: 2
      }}
      elevation={8}
    >
      {/* Header */}
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
        <Typography variant="h6">
          Technical Indicators
          {enabledCount > 0 && (
            <Chip 
              label={`${enabledCount} active`} 
              size="small" 
              color="primary" 
              sx={{ ml: 1 }} 
            />
          )}
        </Typography>
        <Box>
          <Tooltip title="Reset All">
            <IconButton size="small" onClick={onResetAll}>
              <Refresh fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title="Close">
            <IconButton size="small" onClick={onClose}>
              <Close fontSize="small" />
            </IconButton>
          </Tooltip>
        </Box>
      </Box>

      <Divider sx={{ mb: 2 }} />

      {/* Indicators List */}
      {Object.entries(indicators).map(([key, settings]) => {
        const indicatorKey = key as keyof AllIndicatorSettings;
        const isExpanded = expandedPanels.includes(key);
        
        return (
          <Accordion
            key={key}
            expanded={isExpanded}
            onChange={() => handlePanelToggle(key)}
            sx={{ 
              '&:before': { display: 'none' },
              boxShadow: 'none',
              border: '1px solid',
              borderColor: 'divider',
              mb: 1
            }}
          >
            <AccordionSummary
              expandIcon={<ExpandMore />}
              sx={{ 
                minHeight: 48,
                '&.Mui-expanded': { minHeight: 48 }
              }}
            >
              <Box display="flex" alignItems="center" width="100%">
                <FormControlLabel
                  control={
                    <Switch
                      checked={settings.enabled}
                      onChange={() => handleIndicatorToggle(indicatorKey)}
                      size="small"
                      onClick={(e) => e.stopPropagation()}
                    />
                  }
                  label={
                    <Typography variant="body2" sx={{ fontWeight: settings.enabled ? 600 : 400 }}>
                      {indicatorDescriptions[indicatorKey]}
                    </Typography>
                  }
                  sx={{ flexGrow: 1, mr: 0 }}
                />
                {settings.enabled && (
                  <Box
                    sx={{
                      width: 16,
                      height: 16,
                      backgroundColor: settings.color || defaultColors[indicatorKey],
                      borderRadius: '50%',
                      ml: 1
                    }}
                  />
                )}
              </Box>
            </AccordionSummary>
            
            {settings.enabled && (
              <AccordionDetails sx={{ pt: 0 }}>
                {renderIndicatorControls(indicatorKey, settings)}
                
                <Box mt={2}>
                  <Typography variant="body2" gutterBottom>Color</Typography>
                  <TextField
                    type="color"
                    value={settings.color || defaultColors[indicatorKey]}
                    onChange={(e) => handleColorChange(indicatorKey, e.target.value)}
                    size="small"
                    sx={{ width: 60 }}
                  />
                </Box>
              </AccordionDetails>
            )}
          </Accordion>
        );
      })}

      {/* Apply Button */}
      <Box mt={3}>
        <Button
          fullWidth
          variant="contained"
          onClick={onApplyChanges}
          disabled={enabledCount === 0}
        >
          Apply Changes
        </Button>
      </Box>
    </Paper>
  );
};

export default IndicatorPanel;
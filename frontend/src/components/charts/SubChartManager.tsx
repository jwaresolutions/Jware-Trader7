import React, { useState, useCallback, useMemo } from 'react';
import {
  Box,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  Typography,
  Chip,
  Divider,
  Grid,
  Slider,
  Switch,
  FormControlLabel,
} from '@mui/material';
import {
  Add as AddIcon,
  Delete as DeleteIcon,
  ExpandMore as ExpandMoreIcon,
  TrendingUp as TrendingUpIcon,
} from '@mui/icons-material';
import { IndicatorConfig, VisualizationSettings } from '../../types/chart';

interface SubChartManagerProps {
  indicators: IndicatorConfig[];
  onAddIndicator: (indicator: IndicatorConfig) => void;
  onRemoveIndicator: (indicatorId: string) => void;
  onUpdateIndicator: (indicatorId: string, updates: Partial<IndicatorConfig>) => void;
  height?: number;
}

// Available technical indicators
const AVAILABLE_INDICATORS = [
  // Trend Indicators
  { id: 'SMA', name: 'Simple Moving Average', category: 'Trend', subChart: false },
  { id: 'EMA', name: 'Exponential Moving Average', category: 'Trend', subChart: false },
  { id: 'BOLLINGER', name: 'Bollinger Bands', category: 'Trend', subChart: false },
  { id: 'ICHIMOKU', name: 'Ichimoku Cloud', category: 'Trend', subChart: false },
  
  // Momentum Indicators
  { id: 'RSI', name: 'Relative Strength Index', category: 'Momentum', subChart: true },
  { id: 'MACD', name: 'MACD', category: 'Momentum', subChart: true },
  { id: 'STOCH', name: 'Stochastic Oscillator', category: 'Momentum', subChart: true },
  { id: 'CCI', name: 'Commodity Channel Index', category: 'Momentum', subChart: true },
  
  // Volume Indicators
  { id: 'VOLUME', name: 'Volume', category: 'Volume', subChart: true },
  { id: 'OBV', name: 'On-Balance Volume', category: 'Volume', subChart: true },
  { id: 'VWAP', name: 'Volume Weighted Average Price', category: 'Volume', subChart: false },
  
  // Volatility Indicators
  { id: 'ATR', name: 'Average True Range', category: 'Volatility', subChart: true },
  { id: 'VOLATILITY', name: 'Volatility', category: 'Volatility', subChart: true },
];

// Default parameters for each indicator
const DEFAULT_PARAMETERS = {
  SMA: { period: 20 },
  EMA: { period: 20 },
  BOLLINGER: { period: 20, standardDeviations: 2 },
  ICHIMOKU: { conversionPeriod: 9, basePeriod: 26, spanBPeriod: 52 },
  RSI: { period: 14 },
  MACD: { fastPeriod: 12, slowPeriod: 26, signalPeriod: 9 },
  STOCH: { kPeriod: 14, dPeriod: 3 },
  CCI: { period: 20 },
  VOLUME: {},
  OBV: {},
  VWAP: {},
  ATR: { period: 14 },
  VOLATILITY: { period: 20 },
};

// Default visualization settings
const DEFAULT_VISUALIZATION: VisualizationSettings = {
  color: '#2196f3',
  lineWidth: 1,
  opacity: 1,
  showValues: true,
};

const SubChartManager: React.FC<SubChartManagerProps> = ({
  indicators,
  onAddIndicator,
  onRemoveIndicator,
  onUpdateIndicator,
  height = 200,
}) => {
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [selectedIndicator, setSelectedIndicator] = useState<string>('');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');

  // Filter indicators based on search and category
  const filteredIndicators = useMemo(() => {
    return AVAILABLE_INDICATORS.filter(indicator => {
      const matchesSearch = indicator.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                           indicator.id.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesCategory = selectedCategory === 'All' || indicator.category === selectedCategory;
      return matchesSearch && matchesCategory;
    });
  }, [searchTerm, selectedCategory]);

  // Get unique categories
  const categories = useMemo(() => {
    const cats = ['All', ...new Set(AVAILABLE_INDICATORS.map(ind => ind.category))];
    return cats;
  }, []);

  // Group indicators by subchart requirement
  const { mainChartIndicators, subChartIndicators } = useMemo(() => {
    const main = indicators.filter(ind => !ind.subChart);
    const sub = indicators.filter(ind => ind.subChart);
    return { mainChartIndicators: main, subChartIndicators: sub };
  }, [indicators]);

  const handleAddIndicator = useCallback(() => {
    if (!selectedIndicator) return;
    
    const indicatorInfo = AVAILABLE_INDICATORS.find(ind => ind.id === selectedIndicator);
    if (!indicatorInfo) return;

    const newIndicator: IndicatorConfig = {
      id: `${selectedIndicator}_${Date.now()}`,
      type: selectedIndicator,
      parameters: DEFAULT_PARAMETERS[selectedIndicator as keyof typeof DEFAULT_PARAMETERS] || {},
      subChart: indicatorInfo.subChart,
      visualization: DEFAULT_VISUALIZATION,
    };

    onAddIndicator(newIndicator);
    setShowAddDialog(false);
    setSelectedIndicator('');
  }, [selectedIndicator, onAddIndicator]);

  const handleParameterChange = useCallback((indicatorId: string, paramName: string, value: any) => {
    onUpdateIndicator(indicatorId, {
      parameters: {
        ...indicators.find(ind => ind.id === indicatorId)?.parameters,
        [paramName]: value,
      },
    });
  }, [indicators, onUpdateIndicator]);

  const handleVisualizationChange = useCallback((indicatorId: string, vizProp: keyof VisualizationSettings, value: any) => {
    const indicator = indicators.find(ind => ind.id === indicatorId);
    if (!indicator) return;

    onUpdateIndicator(indicatorId, {
      visualization: {
        ...indicator.visualization,
        [vizProp]: value,
      },
    });
  }, [indicators, onUpdateIndicator]);

  const renderIndicatorControls = (indicator: IndicatorConfig) => {
    const indicatorInfo = AVAILABLE_INDICATORS.find(ind => ind.id === indicator.type);
    if (!indicatorInfo) return null;

    return (
      <Accordion key={indicator.id}>
        <AccordionSummary expandIcon={<ExpandMoreIcon />}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, width: '100%' }}>
            <TrendingUpIcon fontSize="small" />
            <Typography variant="body2">{indicatorInfo.name}</Typography>
            <Chip
              label={indicator.subChart ? 'Sub-chart' : 'Main'}
              size="small"
              variant="outlined"
              color={indicator.subChart ? 'secondary' : 'primary'}
            />
          </Box>
        </AccordionSummary>
        <AccordionDetails>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {/* Parameters */}
            <Typography variant="subtitle2">Parameters</Typography>
            <Grid container spacing={2}>
              {Object.entries(indicator.parameters).map(([key, value]) => (
                <Grid item xs={6} key={key}>
                  <TextField
                    label={key.charAt(0).toUpperCase() + key.slice(1)}
                    type="number"
                    value={value}
                    onChange={(e) => handleParameterChange(indicator.id, key, parseInt(e.target.value))}
                    size="small"
                    fullWidth
                  />
                </Grid>
              ))}
            </Grid>

            {/* Visualization Settings */}
            <Divider />
            <Typography variant="subtitle2">Visualization</Typography>
            <Grid container spacing={2}>
              <Grid item xs={6}>
                <TextField
                  label="Color"
                  type="color"
                  value={indicator.visualization.color}
                  onChange={(e) => handleVisualizationChange(indicator.id, 'color', e.target.value)}
                  size="small"
                  fullWidth
                />
              </Grid>
              <Grid item xs={6}>
                <Box sx={{ px: 2 }}>
                  <Typography variant="body2" gutterBottom>Line Width</Typography>
                  <Slider
                    value={indicator.visualization.lineWidth}
                    onChange={(_, value) => handleVisualizationChange(indicator.id, 'lineWidth', value)}
                    min={1}
                    max={5}
                    step={1}
                    marks
                    size="small"
                  />
                </Box>
              </Grid>
              <Grid item xs={6}>
                <Box sx={{ px: 2 }}>
                  <Typography variant="body2" gutterBottom>Opacity</Typography>
                  <Slider
                    value={indicator.visualization.opacity}
                    onChange={(_, value) => handleVisualizationChange(indicator.id, 'opacity', value)}
                    min={0.1}
                    max={1}
                    step={0.1}
                    size="small"
                  />
                </Box>
              </Grid>
              <Grid item xs={6}>
                <FormControlLabel
                  control={
                    <Switch
                      checked={indicator.visualization.showValues}
                      onChange={(e) => handleVisualizationChange(indicator.id, 'showValues', e.target.checked)}
                      size="small"
                    />
                  }
                  label="Show Values"
                />
              </Grid>
            </Grid>

            {/* Remove Button */}
            <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 1 }}>
              <Button
                color="error"
                startIcon={<DeleteIcon />}
                onClick={() => onRemoveIndicator(indicator.id)}
                size="small"
              >
                Remove
              </Button>
            </Box>
          </Box>
        </AccordionDetails>
      </Accordion>
    );
  };

  return (
    <Box sx={{ height, display: 'flex', flexDirection: 'column' }}>
      {/* Header */}
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1, borderBottom: 1, borderColor: 'divider' }}>
        <Typography variant="h6">Technical Indicators</Typography>
        <Button
          variant="contained"
          size="small"
          startIcon={<AddIcon />}
          onClick={() => setShowAddDialog(true)}
        >
          Add Indicator
        </Button>
      </Box>

      {/* Indicators List */}
      <Box sx={{ flex: 1, overflow: 'auto', p: 1 }}>
        {indicators.length === 0 ? (
          <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', textAlign: 'center' }}>
            <TrendingUpIcon sx={{ fontSize: 48, color: 'text.secondary', mb: 1 }} />
            <Typography variant="body2" color="text.secondary">
              No indicators added yet
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Click "Add Indicator" to get started
            </Typography>
          </Box>
        ) : (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            {/* Main Chart Indicators */}
            {mainChartIndicators.length > 0 && (
              <Box>
                <Typography variant="body2" color="text.secondary" gutterBottom>
                  Main Chart Indicators
                </Typography>
                {mainChartIndicators.map(renderIndicatorControls)}
              </Box>
            )}

            {/* Sub Chart Indicators */}
            {subChartIndicators.length > 0 && (
              <Box>
                {mainChartIndicators.length > 0 && <Divider sx={{ my: 1 }} />}
                <Typography variant="body2" color="text.secondary" gutterBottom>
                  Sub-Chart Indicators
                </Typography>
                {subChartIndicators.map(renderIndicatorControls)}
              </Box>
            )}
          </Box>
        )}
      </Box>

      {/* Add Indicator Dialog */}
      <Dialog open={showAddDialog} onClose={() => setShowAddDialog(false)} maxWidth="md" fullWidth>
        <DialogTitle>Add Technical Indicator</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
            {/* Search and Filter */}
            <Box sx={{ display: 'flex', gap: 2 }}>
              <TextField
                label="Search indicators"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                size="small"
                fullWidth
              />
              <FormControl size="small" sx={{ minWidth: 120 }}>
                <InputLabel>Category</InputLabel>
                <Select
                  value={selectedCategory}
                  label="Category"
                  onChange={(e) => setSelectedCategory(e.target.value)}
                >
                  {categories.map(cat => (
                    <MenuItem key={cat} value={cat}>{cat}</MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Box>

            {/* Indicator Selection */}
            <FormControl fullWidth>
              <InputLabel>Select Indicator</InputLabel>
              <Select
                value={selectedIndicator}
                label="Select Indicator"
                onChange={(e) => setSelectedIndicator(e.target.value)}
              >
                {filteredIndicators.map(indicator => (
                  <MenuItem key={indicator.id} value={indicator.id}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, width: '100%' }}>
                      <Typography>{indicator.name}</Typography>
                      <Chip
                        label={indicator.category}
                        size="small"
                        variant="outlined"
                        sx={{ ml: 'auto' }}
                      />
                      <Chip
                        label={indicator.subChart ? 'Sub-chart' : 'Main'}
                        size="small"
                        color={indicator.subChart ? 'secondary' : 'primary'}
                      />
                    </Box>
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            {/* Preview/Description */}
            {selectedIndicator && (
              <Box sx={{ p: 2, backgroundColor: 'background.default', borderRadius: 1 }}>
                <Typography variant="body2" color="text.secondary">
                  {AVAILABLE_INDICATORS.find(ind => ind.id === selectedIndicator)?.name} will be added to the{' '}
                  {AVAILABLE_INDICATORS.find(ind => ind.id === selectedIndicator)?.subChart ? 'sub-chart' : 'main chart'}.
                </Typography>
              </Box>
            )}
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setShowAddDialog(false)}>Cancel</Button>
          <Button
            onClick={handleAddIndicator}
            variant="contained"
            disabled={!selectedIndicator}
          >
            Add Indicator
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default SubChartManager;
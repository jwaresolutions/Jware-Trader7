import React, { useState, useCallback, useEffect } from 'react';
import {
  Box,
  Paper,
  Typography,
  IconButton,
  Menu,
  MenuItem,
  TextField,
  Autocomplete,
  Chip,
  Divider,
  FormControl,
  InputLabel,
  Select,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Tooltip,
} from '@mui/material';
import {
  MoreVert as MoreVertIcon,
  Fullscreen as FullscreenIcon,
  Close as CloseIcon,
  Settings as SettingsIcon,
  TrendingUp as TrendingUpIcon,
  ShowChart as ShowChartIcon,
  Height as HeightIcon,
} from '@mui/icons-material';
import { ChartConfig, MarketType, TimeframeOption, AggregationType, IndicatorConfig } from '../../types/chart';
import ChartContainer from './ChartContainer.tsx';
import SubChartManager from './SubChartManager.tsx';
import ChartHeightAdjuster from './ChartHeightAdjuster.tsx';
import ResizeHandle from './ResizeHandle.tsx';

interface ChartGridItemProps {
  chart: ChartConfig;
  height: number;
  baseHeight: number;
  columns: number;
  onRemove: () => void;
  onUpdate: (updates: Partial<ChartConfig>) => void;
}

// Market symbols
const NASDAQ_SYMBOLS = ['AAPL', 'GOOGL', 'MSFT', 'AMZN', 'TSLA', 'NVDA', 'META', 'NFLX', 'AMD', 'INTC'];
const CRYPTO_SYMBOLS = ['BTCUSD', 'ETHUSD', 'ADAUSD', 'SOLUSD', 'MATICUSD', 'DOGEUSD', 'LTCUSD', 'LINKUSD'];

// Timeframes based on market type
const STOCK_TIMEFRAMES: TimeframeOption[] = ['1min', '5min', '15min', '30min', '1hour', '4hour', '1day'];
const CRYPTO_TIMEFRAMES: TimeframeOption[] = ['1sec', '10sec', '1min', '5min', '15min', '30min', '1hour', '4hour', '1day'];

const ChartGridItem: React.FC<ChartGridItemProps> = ({
  chart,
  height,
  baseHeight,
  columns,
  onRemove,
  onUpdate,
}) => {
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [showIndicators, setShowIndicators] = useState(false);
  const [showHeightAdjuster, setShowHeightAdjuster] = useState(false);
  const [tempSettings, setTempSettings] = useState<Partial<ChartConfig>>(chart);
  const [currentHeight, setCurrentHeight] = useState(height);

  const handleMenuClick = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
  };

  const handleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      // Enter fullscreen
      const chartElement = document.querySelector(`[data-chart-id="${chart.id}"]`);
      if (chartElement) {
        chartElement.requestFullscreen().then(() => {
          onUpdate({ isFullscreen: true });
        }).catch((err) => {
          console.error('Error entering fullscreen:', err);
        });
      }
    } else {
      // Exit fullscreen
      document.exitFullscreen().then(() => {
        onUpdate({ isFullscreen: false });
      }).catch((err) => {
        console.error('Error exiting fullscreen:', err);
      });
    }
    handleMenuClose();
  }, [onUpdate, chart.id]);

  const handleShowSettings = useCallback(() => {
    setTempSettings(chart);
    setShowSettings(true);
    handleMenuClose();
  }, [chart]);

  const handleShowIndicators = useCallback(() => {
    setShowIndicators(true);
    handleMenuClose();
  }, []);

  const handleShowHeightAdjuster = useCallback(() => {
    setShowHeightAdjuster(true);
    handleMenuClose();
  }, []);

  const handleHeightChange = useCallback((newHeight: number | undefined) => {
    onUpdate({ customHeight: newHeight });
  }, [onUpdate]);

  const handleResizeHandleDrag = useCallback((newHeight: number) => {
    setCurrentHeight(newHeight);
    onUpdate({ customHeight: newHeight });
  }, [onUpdate, setCurrentHeight]);

  // Update current height when prop changes
  useEffect(() => {
    setCurrentHeight(height);
  }, [height]);

  const handleAddIndicator = useCallback((indicator: IndicatorConfig) => {
    const updatedIndicators = [...chart.indicators, indicator];
    onUpdate({ indicators: updatedIndicators });
  }, [chart.indicators, onUpdate]);

  const handleRemoveIndicator = useCallback((indicatorId: string) => {
    const updatedIndicators = chart.indicators.filter(ind => ind.id !== indicatorId);
    onUpdate({ indicators: updatedIndicators });
  }, [chart.indicators, onUpdate]);

  const handleUpdateIndicator = useCallback((indicatorId: string, updates: Partial<IndicatorConfig>) => {
    const updatedIndicators = chart.indicators.map(ind =>
      ind.id === indicatorId ? { ...ind, ...updates } : ind
    );
    onUpdate({ indicators: updatedIndicators });
  }, [chart.indicators, onUpdate]);

  const handleRemove = useCallback(() => {
    onRemove();
    handleMenuClose();
  }, [onRemove]);

  const handleSettingsClose = () => {
    setShowSettings(false);
    setTempSettings(chart);
  };

  const handleSettingsSave = () => {
    onUpdate(tempSettings);
    setShowSettings(false);
  };

  const handleMarketChange = (market: MarketType) => {
    const newTimeframes = market === 'CRYPTO' ? CRYPTO_TIMEFRAMES : STOCK_TIMEFRAMES;
    const currentTimeframe = tempSettings.timeframe || chart.timeframe;
    const validTimeframe = newTimeframes.includes(currentTimeframe) 
      ? currentTimeframe 
      : newTimeframes[2]; // Default to 3rd option (usually 15min)

    setTempSettings({
      ...tempSettings,
      market,
      timeframe: validTimeframe,
      symbol: '', // Reset symbol when changing market
    });
  };

  const availableSymbols = tempSettings.market === 'CRYPTO' ? CRYPTO_SYMBOLS : NASDAQ_SYMBOLS;
  const availableTimeframes = tempSettings.market === 'CRYPTO' ? CRYPTO_TIMEFRAMES : STOCK_TIMEFRAMES;

  // Handle fullscreen changes
  useEffect(() => {
    const handleFullscreenChange = () => {
      if (!document.fullscreenElement && chart.isFullscreen) {
        onUpdate({ isFullscreen: false });
      }
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, [chart.isFullscreen, onUpdate]);

  return (
    <>
      <Paper
        data-chart-id={chart.id}
        sx={{
          height: currentHeight,
          display: 'flex',
          flexDirection: 'column',
          position: 'relative',
          overflow: 'hidden',
          ...(chart.isFullscreen && {
            position: 'fixed',
            top: 0,
            left: 0,
            width: '100vw',
            height: '100vh',
            zIndex: 9999,
          }),
        }}
      >
        {/* Chart Header */}
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            p: 1,
            backgroundColor: 'background.default',
            borderBottom: 1,
            borderColor: 'divider',
            minHeight: 48,
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flex: 1 }}>
            {/* Market Badge */}
            <Chip
              label={chart.market}
              size="small"
              color={chart.market === 'CRYPTO' ? 'warning' : 'primary'}
              variant="outlined"
            />
            
            {/* Symbol */}
            <Typography variant="h6" component="div">
              {chart.symbol}
            </Typography>
            
            {/* Timeframe */}
            <Chip
              label={chart.timeframe}
              size="small"
              variant="outlined"
            />
            
            {/* Indicators Count */}
            {chart.indicators.length > 0 && (
              <Chip
                label={`${chart.indicators.length} indicators`}
                size="small"
                color="primary"
                variant="filled"
              />
            )}

            {/* Custom Height Indicator */}
            {chart.customHeight && (
              <Chip
                label={`${chart.customHeight}px`}
                size="small"
                color="secondary"
                variant="outlined"
                sx={{
                  fontSize: '0.7rem',
                  height: 20,
                }}
              />
            )}
          </Box>

          {/* Controls */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            {/* Height Adjustment Button */}
            <Tooltip title="Adjust Height">
              <IconButton
                size="small"
                onClick={handleShowHeightAdjuster}
                sx={{
                  backgroundColor: chart.customHeight ? 'secondary.main' : 'transparent',
                  color: chart.customHeight ? 'secondary.contrastText' : 'text.primary',
                  '&:hover': {
                    backgroundColor: chart.customHeight ? 'secondary.dark' : 'action.hover',
                  }
                }}
              >
                <HeightIcon fontSize="small" />
              </IconButton>
            </Tooltip>

            {/* Technical Indicators Button - More Prominent */}
            <Tooltip title="Technical Indicators">
              <IconButton
                size="small"
                onClick={handleShowIndicators}
                sx={{
                  backgroundColor: chart.indicators.length > 0 ? 'primary.main' : 'transparent',
                  color: chart.indicators.length > 0 ? 'primary.contrastText' : 'text.primary',
                  '&:hover': {
                    backgroundColor: chart.indicators.length > 0 ? 'primary.dark' : 'action.hover',
                  }
                }}
              >
                <ShowChartIcon fontSize="small" />
              </IconButton>
            </Tooltip>

            {chart.isFullscreen ? (
              <Tooltip title="Exit Fullscreen">
                <IconButton size="small" onClick={handleFullscreen}>
                  <CloseIcon />
                </IconButton>
              </Tooltip>
            ) : (
              <Tooltip title="Fullscreen">
                <IconButton size="small" onClick={handleFullscreen}>
                  <FullscreenIcon />
                </IconButton>
              </Tooltip>
            )}
            
            <Tooltip title="More Options">
              <IconButton size="small" onClick={handleMenuClick}>
                <MoreVertIcon />
              </IconButton>
            </Tooltip>
          </Box>
        </Box>

        {/* Chart Content */}
        <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
          <ChartContainer
            symbol={chart.symbol}
            defaultTimeframe={chart.timeframe}
            availableTimeframes={availableTimeframes}
            height={currentHeight - 48} // Use as min-height constraint
            showToolbar={false}
            enableRealTime={true}
            _onSymbolChange={(symbol) => onUpdate({ symbol })}
            indicators={chart.indicators}
          />
        </Box>

        {/* Resize Handle */}
        {!chart.isFullscreen && (
          <ResizeHandle
            onResize={handleResizeHandleDrag}
            minHeight={baseHeight * 0.5}
            maxHeight={baseHeight * 2.5}
            currentHeight={currentHeight}
          />
        )}

        {/* Context Menu */}
        <Menu
          anchorEl={anchorEl}
          open={Boolean(anchorEl)}
          onClose={handleMenuClose}
          PaperProps={{
            sx: {
              minWidth: 200,
            }
          }}
        >
          <MenuItem onClick={handleShowSettings}>
            <SettingsIcon sx={{ mr: 1 }} fontSize="small" />
            Chart Settings
          </MenuItem>
          <MenuItem onClick={handleShowHeightAdjuster} sx={{
            backgroundColor: chart.customHeight ? 'action.selected' : 'transparent'
          }}>
            <HeightIcon sx={{ mr: 1 }} fontSize="small" />
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
              <span>Adjust Height</span>
              {chart.customHeight && (
                <Chip
                  label={`${chart.customHeight}px`}
                  size="small"
                  color="secondary"
                  sx={{ ml: 1 }}
                />
              )}
            </Box>
          </MenuItem>
          <MenuItem onClick={handleShowIndicators} sx={{
            backgroundColor: chart.indicators.length > 0 ? 'action.selected' : 'transparent'
          }}>
            <TrendingUpIcon sx={{ mr: 1 }} fontSize="small" />
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
              <span>Technical Indicators</span>
              {chart.indicators.length > 0 && (
                <Chip
                  label={chart.indicators.length}
                  size="small"
                  color="primary"
                  sx={{ ml: 1, minWidth: 24 }}
                />
              )}
            </Box>
          </MenuItem>
          <MenuItem onClick={handleFullscreen}>
            <FullscreenIcon sx={{ mr: 1 }} fontSize="small" />
            {chart.isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
          </MenuItem>
          <Divider />
          <MenuItem onClick={handleRemove} sx={{ color: 'error.main' }}>
            <CloseIcon sx={{ mr: 1 }} fontSize="small" />
            Remove Chart
          </MenuItem>
        </Menu>
      </Paper>

      {/* Settings Dialog */}
      <Dialog open={showSettings} onClose={handleSettingsClose} maxWidth="sm" fullWidth>
        <DialogTitle>Chart Settings</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
            {/* Market Selection */}
            <FormControl fullWidth>
              <InputLabel>Market</InputLabel>
              <Select
                value={tempSettings.market || chart.market}
                label="Market"
                onChange={(e) => handleMarketChange(e.target.value as MarketType)}
              >
                <MenuItem value="NASDAQ">NASDAQ</MenuItem>
                <MenuItem value="CRYPTO">Crypto</MenuItem>
              </Select>
            </FormControl>

            {/* Symbol Selection */}
            <Autocomplete
              value={tempSettings.symbol || chart.symbol}
              onChange={(_, newValue) => setTempSettings({ ...tempSettings, symbol: newValue || '' })}
              options={availableSymbols}
              freeSolo
              renderInput={(params) => (
                <TextField
                  {...params}
                  label="Symbol"
                  placeholder="Enter symbol..."
                />
              )}
            />

            {/* Timeframe Selection */}
            <FormControl fullWidth>
              <InputLabel>Timeframe</InputLabel>
              <Select
                value={tempSettings.timeframe || chart.timeframe}
                label="Timeframe"
                onChange={(e) => setTempSettings({ ...tempSettings, timeframe: e.target.value as TimeframeOption })}
              >
                {availableTimeframes.map((tf) => (
                  <MenuItem key={tf} value={tf}>
                    {tf}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            {/* Aggregation Type */}
            <FormControl fullWidth>
              <InputLabel>Aggregation</InputLabel>
              <Select
                value={tempSettings.aggregation || chart.aggregation}
                label="Aggregation"
                onChange={(e) => setTempSettings({ ...tempSettings, aggregation: e.target.value as AggregationType })}
              >
                <MenuItem value="time">Time-based</MenuItem>
                <MenuItem value="tick">Tick-based</MenuItem>
                <MenuItem value="volume">Volume-based</MenuItem>
                <MenuItem value="renko">Price-based (Renko)</MenuItem>
              </Select>
            </FormControl>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleSettingsClose}>Cancel</Button>
          <Button onClick={handleSettingsSave} variant="contained">
            Apply Changes
          </Button>
        </DialogActions>
      </Dialog>

      {/* Indicators Dialog */}
      <Dialog open={showIndicators} onClose={() => setShowIndicators(false)} maxWidth="lg" fullWidth>
        <DialogTitle>Technical Indicators - {chart.symbol}</DialogTitle>
        <DialogContent>
          <SubChartManager
            indicators={chart.indicators}
            onAddIndicator={handleAddIndicator}
            onRemoveIndicator={handleRemoveIndicator}
            onUpdateIndicator={handleUpdateIndicator}
            height={400}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setShowIndicators(false)} variant="contained">
            Close
          </Button>
        </DialogActions>
      </Dialog>

      {/* Height Adjuster Dialog */}
      <Dialog open={showHeightAdjuster} onClose={() => setShowHeightAdjuster(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Chart Height Adjustment - {chart.symbol}</DialogTitle>
        <DialogContent sx={{ p: 0 }}>
          <ChartHeightAdjuster
            currentHeight={chart.customHeight}
            baseHeight={baseHeight}
            columns={columns}
            onChange={handleHeightChange}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setShowHeightAdjuster(false)} variant="contained">
            Close
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
};

export default ChartGridItem;
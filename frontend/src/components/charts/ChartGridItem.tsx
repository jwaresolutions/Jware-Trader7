import React, { useState, useCallback, useEffect } from 'react';
import {
  Box,
  Paper,
  Typography,
  IconButton,
  Menu,
  MenuItem,
  Chip,
  Divider,
  Tooltip,
  ListItemIcon,
  ListItemText,
} from '@mui/material';
import {
  MoreVert as MoreVertIcon,
  Fullscreen as FullscreenIcon,
  Close as CloseIcon,
  Delete as DeleteIcon,
  TrendingUp as TrendingUpIcon,
  ShowChart as ShowChartIcon,
  Height as HeightIcon,
  Today as TodayIcon,
  Business as BusinessIcon,
  Timeline as TimelineIcon,
} from '@mui/icons-material';
import { ChartConfig, MarketType, TimeframeOption, AggregationType, IndicatorConfig } from '../../types/chart';
import ChartContainer from './ChartContainer.tsx';
import SubChartManager from './SubChartManager.tsx';
import ChartHeightAdjuster from './ChartHeightAdjuster.tsx';
import ResizeHandle from './ResizeHandle.tsx';
import { Dialog, DialogTitle, DialogContent, DialogActions, Button } from '@mui/material';

interface ChartGridItemProps {
  chart: ChartConfig;
  height: number;
  baseHeight: number;
  columns: number;
  totalCharts: number;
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
  totalCharts,
  onRemove,
  onUpdate,
}) => {
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [showIndicators, setShowIndicators] = useState(false);
  const [showHeightAdjuster, setShowHeightAdjuster] = useState(false);
  const [currentHeight, setCurrentHeight] = useState(height);
  const [currentDate] = useState(new Date().toLocaleDateString());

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

  // Direct update handlers for menu-based settings
  const handleMarketChange = useCallback((market: MarketType) => {
    const newTimeframes = market === 'CRYPTO' ? CRYPTO_TIMEFRAMES : STOCK_TIMEFRAMES;
    const currentTimeframe = chart.timeframe;
    const validTimeframe = newTimeframes.includes(currentTimeframe) 
      ? currentTimeframe 
      : newTimeframes[2]; // Default to 3rd option (usually 15min)

    onUpdate({
      market,
      timeframe: validTimeframe,
      symbol: market === 'CRYPTO' ? 'BTCUSD' : 'AAPL', // Reset to default symbol
    });
    handleMenuClose();
  }, [chart.timeframe, onUpdate]);

  const handleSymbolChange = useCallback((symbol: string) => {
    onUpdate({ symbol });
    handleMenuClose();
  }, [onUpdate]);

  const handleTimeframeChange = useCallback((timeframe: TimeframeOption) => {
    onUpdate({ timeframe });
    handleMenuClose();
  }, [onUpdate]);

  const handleAggregationChange = useCallback((aggregation: AggregationType) => {
    onUpdate({ aggregation });
    handleMenuClose();
  }, [onUpdate]);

  const availableSymbols = chart.market === 'CRYPTO' ? CRYPTO_SYMBOLS : NASDAQ_SYMBOLS;
  const availableTimeframes = chart.market === 'CRYPTO' ? CRYPTO_TIMEFRAMES : STOCK_TIMEFRAMES;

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

            {/* Date */}
            <Chip
              label={currentDate}
              size="small"
              color="info"
              variant="outlined"
              icon={<TodayIcon />}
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
              minWidth: 220,
            }
          }}
        >
          {/* Market Selection */}
          <MenuItem onClick={() => handleMarketChange('NASDAQ')} disabled={chart.market === 'NASDAQ'}>
            <ListItemIcon>
              <BusinessIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText>NASDAQ Market</ListItemText>
          </MenuItem>
          <MenuItem onClick={() => handleMarketChange('CRYPTO')} disabled={chart.market === 'CRYPTO'}>
            <ListItemIcon>
              <BusinessIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText>Crypto Market</ListItemText>
          </MenuItem>
          
          <Divider />
          
          {/* Symbol Selection */}
          {availableSymbols.slice(0, 5).map((symbol) => (
            <MenuItem 
              key={symbol} 
              onClick={() => handleSymbolChange(symbol)}
              disabled={chart.symbol === symbol}
            >
              <ListItemIcon>
                <ShowChartIcon fontSize="small" />
              </ListItemIcon>
              <ListItemText>{symbol}</ListItemText>
            </MenuItem>
          ))}
          
          <Divider />
          
          {/* Timeframe Selection */}
          {availableTimeframes.slice(2, 6).map((timeframe) => (
            <MenuItem 
              key={timeframe} 
              onClick={() => handleTimeframeChange(timeframe)}
              disabled={chart.timeframe === timeframe}
            >
              <ListItemIcon>
                <TimelineIcon fontSize="small" />
              </ListItemIcon>
              <ListItemText>{timeframe}</ListItemText>
            </MenuItem>
          ))}
          
          <Divider />
          
          {/* Aggregation Types */}
          <MenuItem onClick={() => handleAggregationChange('time')} disabled={chart.aggregation === 'time'}>
            <ListItemIcon>
              <TimelineIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText>Time-based</ListItemText>
          </MenuItem>
          <MenuItem onClick={() => handleAggregationChange('volume')} disabled={chart.aggregation === 'volume'}>
            <ListItemIcon>
              <TimelineIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText>Volume-based</ListItemText>
          </MenuItem>
          
          <Divider />

          <MenuItem onClick={handleShowHeightAdjuster} sx={{
            backgroundColor: chart.customHeight ? 'action.selected' : 'transparent'
          }}>
            <ListItemIcon>
              <HeightIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText>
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
            </ListItemText>
          </MenuItem>
          
          <MenuItem onClick={handleShowIndicators} sx={{
            backgroundColor: chart.indicators.length > 0 ? 'action.selected' : 'transparent'
          }}>
            <ListItemIcon>
              <TrendingUpIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText>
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
            </ListItemText>
          </MenuItem>
          
          <MenuItem onClick={handleFullscreen}>
            <ListItemIcon>
              <FullscreenIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText>{chart.isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}</ListItemText>
          </MenuItem>
          
          <Divider />
          
          <MenuItem
            onClick={handleRemove}
            disabled={totalCharts <= 1}
            sx={{
              color: totalCharts <= 1 ? 'text.disabled' : 'error.main',
              '&.Mui-disabled': {
                opacity: 0.5
              }
            }}
          >
            <ListItemIcon>
              <DeleteIcon fontSize="small" sx={{
                color: totalCharts <= 1 ? 'text.disabled' : 'error.main'
              }} />
            </ListItemIcon>
            <ListItemText>
              {totalCharts <= 1 ? 'Cannot Delete Last Chart' : 'Delete Chart'}
            </ListItemText>
          </MenuItem>
        </Menu>
      </Paper>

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
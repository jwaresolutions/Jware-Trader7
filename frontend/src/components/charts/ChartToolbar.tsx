import React from 'react';
import {
  Box,
  Paper,
  IconButton,
  Tooltip,
  Divider,
  ButtonGroup,
  useTheme
} from '@mui/material';
import {
  ZoomIn,
  ZoomOut,
  ZoomOutMap,
  GridOn,
  GridOff,
  Fullscreen,
  FullscreenExit,
  Settings,
  TrendingUp
} from '@mui/icons-material';
import TimeframeSelector from './TimeframeSelector.tsx';

interface ChartToolbarProps {
  selectedTimeframe: string;
  onTimeframeChange: (timeframe: string) => void;
  availableTimeframes?: string[];
  showGrid: boolean;
  onToggleGrid: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetZoom: () => void;
  onShowSettings?: () => void;
  onShowIndicators?: () => void;
}

const ChartToolbar: React.FC<ChartToolbarProps> = ({
  selectedTimeframe,
  onTimeframeChange,
  availableTimeframes,
  showGrid,
  onToggleGrid,
  isFullscreen,
  onToggleFullscreen,
  onZoomIn,
  onZoomOut,
  onResetZoom,
  onShowSettings,
  onShowIndicators
}) => {
  const theme = useTheme();

  return (
    <Paper
      elevation={1}
      sx={{
        p: 1,
        display: 'flex',
        alignItems: 'center',
        gap: 2,
        backgroundColor: theme.palette.background.paper,
        borderBottom: `1px solid ${theme.palette.divider}`,
      }}
    >
      {/* Timeframe Selector */}
      <TimeframeSelector
        selectedTimeframe={selectedTimeframe}
        onTimeframeChange={onTimeframeChange}
        availableTimeframes={availableTimeframes}
        size="small"
      />

      <Divider orientation="vertical" flexItem />

      {/* Zoom Controls */}
      <ButtonGroup size="small" variant="outlined">
        <Tooltip title="Zoom In">
          <IconButton size="small" onClick={onZoomIn}>
            <ZoomIn fontSize="small" />
          </IconButton>
        </Tooltip>
        <Tooltip title="Zoom Out">
          <IconButton size="small" onClick={onZoomOut}>
            <ZoomOut fontSize="small" />
          </IconButton>
        </Tooltip>
        <Tooltip title="Reset Zoom">
          <IconButton size="small" onClick={onResetZoom}>
            <ZoomOutMap fontSize="small" />
          </IconButton>
        </Tooltip>
      </ButtonGroup>

      <Divider orientation="vertical" flexItem />

      {/* Display Controls */}
      <Box display="flex" gap={0.5}>
        <Tooltip title={showGrid ? "Hide Grid" : "Show Grid"}>
          <IconButton size="small" onClick={onToggleGrid}>
            {showGrid ? <GridOff fontSize="small" /> : <GridOn fontSize="small" />}
          </IconButton>
        </Tooltip>

        <Tooltip title={isFullscreen ? "Exit Fullscreen" : "Fullscreen"}>
          <IconButton size="small" onClick={onToggleFullscreen}>
            {isFullscreen ? <FullscreenExit fontSize="small" /> : <Fullscreen fontSize="small" />}
          </IconButton>
        </Tooltip>
      </Box>

      {/* Spacer */}
      <Box flexGrow={1} />

      {/* Right side controls */}
      <Box display="flex" gap={0.5}>
        {onShowIndicators && (
          <Tooltip title="Technical Indicators">
            <IconButton size="small" onClick={onShowIndicators}>
              <TrendingUp fontSize="small" />
            </IconButton>
          </Tooltip>
        )}

        {onShowSettings && (
          <Tooltip title="Chart Settings">
            <IconButton size="small" onClick={onShowSettings}>
              <Settings fontSize="small" />
            </IconButton>
          </Tooltip>
        )}
      </Box>
    </Paper>
  );
};

export default ChartToolbar;
import React, { useState, useCallback, useEffect, useRef } from 'react';
import {
  Box,
  Alert,
  Snackbar,
  useTheme,
} from '@mui/material';
import { Time } from 'lightweight-charts';
import TradingChart from './TradingChart.tsx';
import ChartToolbar from './ChartToolbar.tsx';
import { ChartDataPoint } from '../../types/chart';
import IndicatorPanel from './IndicatorPanel.tsx';
import useWebSocket from '../../hooks/useWebSocket.ts';
import useIndicators from '../../hooks/useIndicators.ts';
import { useSelector } from 'react-redux';
import { RootState } from '../../store/store';

interface ChartContainerProps {
  symbol: string;
  defaultTimeframe?: string;
  availableTimeframes?: string[];
  height?: number;
  showToolbar?: boolean;
  enableRealTime?: boolean;
  _onSymbolChange?: (symbol: string) => void;
}

const ChartContainer: React.FC<ChartContainerProps> = ({
  symbol,
  defaultTimeframe = '1h',
  availableTimeframes = ['1m', '5m', '15m', '30m', '1h', '4h', '1d'],
  height = 500,
  showToolbar = true,
  enableRealTime = true,
  _onSymbolChange
}) => {
  const theme = useTheme();
  const chartContainerRef = useRef<HTMLDivElement>(null);

  // Local state
  const [selectedTimeframe, setSelectedTimeframe] = useState(defaultTimeframe);
  const [showGrid, setShowGrid] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [chartData, setChartData] = useState<ChartDataPoint[]>([]);
  const [showIndicatorPanel, setShowIndicatorPanel] = useState(false);

  // Redux state
  const marketData = useSelector((state: RootState) => state.marketData);

  // Initialize indicators hook
  const {
    indicatorSettings,
    updateIndicatorSettings,
    resetAllIndicators
  } = useIndicators(chartData);

  // WebSocket connection for real-time updates
  const { isConnected, error: wsError, subscribe, unsubscribe } = useWebSocket({
    enabled: enableRealTime,
    symbols: [symbol],
    timeframes: [selectedTimeframe]
  });

  // Handle timeframe change
  const handleTimeframeChange = useCallback((newTimeframe: string) => {
    setSelectedTimeframe(newTimeframe);
    setIsLoading(true);
    
    // Unsubscribe from old timeframe and subscribe to new one
    if (enableRealTime) {
      unsubscribe([symbol], [selectedTimeframe]);
      subscribe([symbol], [newTimeframe]);
    }
    
    // TODO: Fetch historical data for new timeframe
    // This would typically make an API call to get historical data
    console.log(`Fetching ${newTimeframe} data for ${symbol}`);
    
    // Simulate loading
    setTimeout(() => {
      setIsLoading(false);
    }, 1000);
  }, [symbol, selectedTimeframe, enableRealTime, subscribe, unsubscribe]);

  // Chart interaction handlers
  const handleZoomIn = useCallback(() => {
    // This would be implemented with chart API methods
    console.log('Zoom in');
  }, []);

  const handleZoomOut = useCallback(() => {
    // This would be implemented with chart API methods
    console.log('Zoom out');
  }, []);

  const handleResetZoom = useCallback(() => {
    // This would be implemented with chart API methods
    console.log('Reset zoom');
  }, []);

  const handleToggleGrid = useCallback(() => {
    setShowGrid(prev => !prev);
  }, []);

  const handleToggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      chartContainerRef.current?.requestFullscreen().then(() => {
        setIsFullscreen(true);
      }).catch((err) => {
        console.error('Error entering fullscreen:', err);
        setError('Could not enter fullscreen mode');
      });
    } else {
      document.exitFullscreen().then(() => {
        setIsFullscreen(false);
      }).catch((err) => {
        console.error('Error exiting fullscreen:', err);
      });
    }
  }, []);



  const handleShowIndicators = useCallback(() => {
    setShowIndicatorPanel(true);
  }, []);

  const handleCloseIndicatorPanel = useCallback(() => {
    setShowIndicatorPanel(false);
  }, []);

  const handleApplyIndicatorChanges = useCallback(() => {
    // Changes are automatically applied via the hook
    console.log('Indicators updated');
  }, []);

  // Handle fullscreen change events
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, []);

  // Update chart data when market data changes
  useEffect(() => {
    const symbolChartData = marketData.chartData[symbol];
    if (symbolChartData && symbolChartData.length > 0) {
      // Convert market data to chart format
      const formattedData: ChartDataPoint[] = symbolChartData.map(item => ({
        time: (new Date(item.timestamp).getTime() / 1000) as Time,
        open: item.open,
        high: item.high,
        low: item.low,
        close: item.close,
        volume: item.volume,
      }));
      setChartData(formattedData);
    }
  }, [marketData.chartData, symbol]);

  // Handle WebSocket errors
  useEffect(() => {
    if (wsError) {
      setError(`Connection error: ${wsError}`);
    }
  }, [wsError]);

  // Generate sample data for demonstration
  useEffect(() => {
    // Always generate sample data for the symbol
    const sampleData: ChartDataPoint[] = [];
    const basePrice = symbol === 'AAPL' ? 175 :
                     symbol === 'GOOGL' ? 2800 :
                     symbol === 'MSFT' ? 380 :
                     symbol === 'BTCUSD' ? 45000 :
                     symbol === 'ETHUSD' ? 2500 : 150;
    
    const now = Date.now();
    const timeframeMinutes = selectedTimeframe === '1min' ? 1 :
                            selectedTimeframe === '5min' ? 5 :
                            selectedTimeframe === '15min' ? 15 :
                            selectedTimeframe === '30min' ? 30 :
                            selectedTimeframe === '1hour' ? 60 :
                            selectedTimeframe === '4hour' ? 240 : 1440;

    for (let i = 100; i >= 0; i--) {
      const time = (now - i * timeframeMinutes * 60 * 1000) / 1000;
      const open = basePrice + (Math.random() - 0.5) * basePrice * 0.1;
      const change = (Math.random() - 0.5) * 0.02;
      const close = open * (1 + change);
      const high = Math.max(open, close) * (1 + Math.random() * 0.01);
      const low = Math.min(open, close) * (1 - Math.random() * 0.01);
      const volume = Math.floor(Math.random() * 1000000);

      sampleData.push({
        time: time as Time,
        open: Number(open.toFixed(2)),
        high: Number(high.toFixed(2)),
        low: Number(low.toFixed(2)),
        close: Number(close.toFixed(2)),
        volume,
      });
    }
    console.log('ChartContainer generated', sampleData.length, 'data points for', symbol);
    setChartData(sampleData);
  }, [selectedTimeframe, symbol]);

  const chartHeight = isFullscreen ? '100vh' : height;
  const toolbarHeight = showToolbar ? 48 : 0;
  const actualChartHeight = chartHeight === '100vh' ? 
    `calc(100vh - ${toolbarHeight}px)` : 
    typeof chartHeight === 'number' ? chartHeight - toolbarHeight : chartHeight;

  return (
    <Box 
      ref={chartContainerRef}
      sx={{ 
        width: '100%',
        height: isFullscreen ? '100vh' : 'auto',
        position: isFullscreen ? 'fixed' : 'relative',
        top: isFullscreen ? 0 : 'auto',
        left: isFullscreen ? 0 : 'auto',
        zIndex: isFullscreen ? 9999 : 'auto',
        backgroundColor: theme.palette.background.paper,
      }}
    >
      {showToolbar && (
        <ChartToolbar
          selectedTimeframe={selectedTimeframe}
          onTimeframeChange={handleTimeframeChange}
          availableTimeframes={availableTimeframes}
          showGrid={showGrid}
          onToggleGrid={handleToggleGrid}
          isFullscreen={isFullscreen}
          onToggleFullscreen={handleToggleFullscreen}
          onZoomIn={handleZoomIn}
          onZoomOut={handleZoomOut}
          onResetZoom={handleResetZoom}
          onShowIndicators={handleShowIndicators}
        />
      )}

      <TradingChart
        symbol={symbol}
        data={chartData}
        _timeframe={selectedTimeframe}
        isLoading={isLoading}
        height={typeof actualChartHeight === 'string' ?
          parseInt(actualChartHeight.replace(/\D/g, '')) || 400 :
          actualChartHeight
        }
      />

      {/* Indicator Panel */}
      {showIndicatorPanel && (
        <IndicatorPanel
          indicators={indicatorSettings}
          onIndicatorChange={updateIndicatorSettings}
          onApplyChanges={handleApplyIndicatorChanges}
          onClose={handleCloseIndicatorPanel}
          onResetAll={resetAllIndicators}
        />
      )}

      {/* Connection status indicator */}
      {enableRealTime && (
        <Box
          sx={{
            position: 'absolute',
            top: showToolbar ? 52 : 8,
            right: 8,
            px: 1,
            py: 0.5,
            borderRadius: 1,
            backgroundColor: isConnected ? 'success.main' : 'error.main',
            color: 'white',
            fontSize: '0.75rem',
            fontWeight: 'bold',
            zIndex: 10,
          }}
        >
          {isConnected ? 'LIVE' : 'OFFLINE'}
        </Box>
      )}

      {/* Error snackbar */}
      <Snackbar
        open={!!error}
        autoHideDuration={6000}
        onClose={() => setError(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert severity="error" onClose={() => setError(null)}>
          {error}
        </Alert>
      </Snackbar>
    </Box>
  );
};

export default ChartContainer;
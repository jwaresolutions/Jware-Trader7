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
import { ChartDataPoint, IndicatorConfig } from '../../types/chart';
import IndicatorPanel from './IndicatorPanel.tsx';
import useWebSocket from '../../hooks/useWebSocket.ts';
import useIndicators from '../../hooks/useIndicators.ts';
import { useSelector } from 'react-redux';
import { RootState } from '../../store/store';
import { RealisticMarketDataGenerator } from '../../services/mockMarketData.ts';
import ChartStats from './ChartStats.tsx';

interface ChartContainerProps {
  symbol: string;
  defaultTimeframe?: string;
  availableTimeframes?: string[];
  height?: number;
  showToolbar?: boolean;
  enableRealTime?: boolean;
  _onSymbolChange?: (symbol: string) => void;
  indicators?: IndicatorConfig[];
}

const ChartContainer: React.FC<ChartContainerProps> = ({
  symbol,
  defaultTimeframe = '1h',
  availableTimeframes = ['1m', '5m', '15m', '30m', '1h', '4h', '1d'],
  height = 500,
  showToolbar = true,
  enableRealTime = true,
  _onSymbolChange,
  indicators = []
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
    
    // Fetch historical data for new timeframe
    const fetchHistoricalData = async () => {
      try {
        console.log(`Fetching ${newTimeframe} data for ${symbol}`);
        
        // Call the API endpoint we implemented
        const response = await fetch(
          `/api/market-data/bars/${symbol}?timeframe=${newTimeframe}&limit=100`
        );
        
        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const data = await response.json();
        
        // Convert API response to chart format
        const formattedData: ChartDataPoint[] = data.bars.map((bar: any) => ({
          time: bar.timestamp as Time,
          open: bar.open,
          high: bar.high,
          low: bar.low,
          close: bar.close,
          volume: bar.volume,
        }));
        
        setChartData(formattedData);
        setIsLoading(false);
        
      } catch (error) {
        console.error('Error fetching historical data:', error);
        setError('Failed to fetch historical data');
        
        // Fallback to generated data
        const realisticData = RealisticMarketDataGenerator.generateRealisticData(
          symbol,
          newTimeframe,
          100
        );
        setChartData(realisticData);
        setIsLoading(false);
      }
    };
    
    fetchHistoricalData();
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

  // Generate realistic market data for demonstration
  useEffect(() => {
    console.log(`Generating realistic market data for ${symbol} (${selectedTimeframe})`);
    
    try {
      // Generate realistic data using the new service
      const realisticData = RealisticMarketDataGenerator.generateRealisticData(
        symbol,
        selectedTimeframe,
        100 // Generate 100 data points
      );
      
      console.log(`Generated ${realisticData.length} realistic data points for ${symbol}:`, {
        firstBar: realisticData[0],
        lastBar: realisticData[realisticData.length - 1],
        sampleVolume: realisticData.slice(-5).map(d => d.volume),
        priceRange: {
          min: Math.min(...realisticData.map(d => d.low)),
          max: Math.max(...realisticData.map(d => d.high))
        }
      });
      
      setChartData(realisticData);
    } catch (error) {
      console.error('Error generating realistic market data:', error);
      
      // Fallback to simple data if there's an error
      const fallbackData: ChartDataPoint[] = [];
      const basePrice = 100;
      const now = Date.now();
      
      for (let i = 10; i >= 0; i--) {
        const time = (now - i * 60 * 60 * 1000) / 1000;
        const price = basePrice + (Math.random() - 0.5) * 10;
        
        fallbackData.push({
          time: time as Time,
          open: price,
          high: price * 1.01,
          low: price * 0.99,
          close: price,
          volume: 1000000,
        });
      }
      
      setChartData(fallbackData);
    }
  }, [selectedTimeframe, symbol]);

  // Simplified height calculation - let components size naturally
  const toolbarHeight = showToolbar ? 48 : 0;
  const chartStatsHeight = (chartData.length > 0 && !isLoading) ? 90 : 0;
  const totalReservedHeight = toolbarHeight + chartStatsHeight;
  
  // Use natural container height with min-height constraint
  const minHeight = typeof height === 'number' ? height : 500;
  const containerHeight = isFullscreen ? '100vh' : 'auto';
  const containerMinHeight = isFullscreen ? '100vh' : `${minHeight}px`;
  
  // For chart height, use flexible sizing
  const actualChartHeight = isFullscreen ?
    `calc(100vh - ${totalReservedHeight}px)` :
    `calc(100% - ${totalReservedHeight}px)`;

  return (
    <Box
      ref={chartContainerRef}
      sx={{
        width: '100%',
        height: containerHeight,
        minHeight: containerMinHeight,
        position: isFullscreen ? 'fixed' : 'relative',
        top: isFullscreen ? 0 : 'auto',
        left: isFullscreen ? 0 : 'auto',
        zIndex: isFullscreen ? 9999 : 'auto',
        backgroundColor: theme.palette.background.paper,
        display: 'flex',
        flexDirection: 'column',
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

      {/* Market Data Statistics */}
      {chartData.length > 0 && !isLoading && (
        <ChartStats data={chartData} symbol={symbol} />
      )}

      <TradingChart
        symbol={symbol}
        data={chartData}
        _timeframe={selectedTimeframe}
        isLoading={isLoading}
        height={actualChartHeight}
        indicators={indicators}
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
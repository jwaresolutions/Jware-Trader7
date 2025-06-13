import React, { useEffect, useRef, useCallback } from 'react';
import { Paper, Typography, Box, Alert } from '@mui/material';
import { createChart, ColorType, Time } from 'lightweight-charts';
import { ChartDataPoint } from '../../types/chart';

interface TradingChartProps {
  symbol: string;
  data: ChartDataPoint[];
  _timeframe: string;
  isLoading?: boolean;
  height?: number | string;
}

const TradingChart: React.FC<TradingChartProps> = ({
  symbol,
  data,
  _timeframe,
  isLoading = false,
  height = 400,
}) => {
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<any>(null);
  const resizeObserverRef = useRef<ResizeObserver | null>(null);

  // Cleanup function
  const cleanupChart = useCallback(() => {
    if (chartRef.current) {
      try {
        chartRef.current.remove();
      } catch (error) {
        console.warn('Chart cleanup error (safe to ignore):', error);
      }
      chartRef.current = null;
    }
    
    if (resizeObserverRef.current) {
      resizeObserverRef.current.disconnect();
      resizeObserverRef.current = null;
    }
  }, []);

  // Chart creation function
  const createLightweightChart = useCallback(() => {
    if (!chartContainerRef.current || !data.length || isLoading) {
      return;
    }

    // Clean up existing chart
    cleanupChart();

    try {
      console.log(`Creating chart for ${symbol} with ${data.length} data points`);

      // Container should exist at this point
      if (!chartContainerRef.current) return;

      // Get container dimensions
      const containerRect = chartContainerRef.current.getBoundingClientRect();
      const chartWidth = Math.max(containerRect.width || 400, 300);
      
      // Handle both string and number heights
      let chartHeight: number;
      if (typeof height === 'string') {
        // For calc() strings, use container height or fallback
        chartHeight = Math.max(containerRect.height || 300, 200);
      } else {
        chartHeight = Math.max(height - 100, 200); // Leave space for header
      }

      console.log(`Chart dimensions: ${chartWidth}x${chartHeight}`);

      const chart = createChart(chartContainerRef.current, {
        layout: {
          background: { type: ColorType.Solid, color: '#ffffff' },
          textColor: '#333',
        },
        width: chartWidth,
        height: chartHeight,
        grid: {
          vertLines: { color: '#e0e0e0' },
          horzLines: { color: '#e0e0e0' },
        },
        rightPriceScale: {
          borderColor: '#cccccc',
          scaleMargins: {
            top: 0.1,
            bottom: 0.2,
          },
        },
        timeScale: {
          borderColor: '#cccccc',
          timeVisible: true,
          secondsVisible: false,
          rightOffset: 10,
          barSpacing: 8,
        },
        crosshair: {
          mode: 1, // Normal mode
        },
      });

      // Add candlestick series
      const candlestickSeries = chart.addCandlestickSeries({
        upColor: '#4caf50',
        downColor: '#f44336',
        borderDownColor: '#f44336',
        borderUpColor: '#4caf50',
        wickDownColor: '#f44336',
        wickUpColor: '#4caf50',
      });

      // Process and validate data
      const chartData = data
        .filter(point =>
          point.time &&
          typeof point.open === 'number' &&
          typeof point.high === 'number' &&
          typeof point.low === 'number' &&
          typeof point.close === 'number' &&
          !isNaN(point.open) &&
          !isNaN(point.high) &&
          !isNaN(point.low) &&
          !isNaN(point.close) &&
          point.high >= point.low &&
          point.high >= Math.max(point.open, point.close) &&
          point.low <= Math.min(point.open, point.close)
        )
        .map(point => ({
          time: point.time as Time,
          open: point.open,
          high: point.high,
          low: point.low,
          close: point.close,
        }))
        .sort((a, b) => Number(a.time) - Number(b.time)); // Ensure chronological order

      // Add volume series if volume data is available
      const hasVolumeData = data.some(point => point.volume && point.volume > 0);
      let volumeSeries: any = null;
      
      if (hasVolumeData) {
        volumeSeries = chart.addHistogramSeries({
          color: '#26a69a',
          priceFormat: {
            type: 'volume',
          },
          priceScaleId: 'volume',
        });
        
        // Configure volume price scale
        chart.priceScale('volume').applyOptions({
          scaleMargins: {
            top: 0.7,
            bottom: 0,
          },
        });

        // Add volume data
        const volumeData = data
          .filter(point => point.volume && point.volume > 0)
          .map(point => ({
            time: point.time as Time,
            value: point.volume || 0,
            color: point.close >= point.open ? '#4caf5080' : '#f4433680',
          }))
          .sort((a, b) => Number(a.time) - Number(b.time));

        if (volumeData.length > 0) {
          volumeSeries.setData(volumeData);
        }
      }

      console.log(`Setting chart data: ${chartData.length} points`, {
        first: chartData[0],
        last: chartData[chartData.length - 1],
        hasVolume: hasVolumeData
      });

      // Set the candlestick data
      if (chartData.length > 0) {
        candlestickSeries.setData(chartData);
        chart.timeScale().fitContent();
        console.log('Chart data set successfully');
      } else {
        console.error('No valid chart data after processing');
        return;
      }

      chartRef.current = chart;

      // Set up resize observer for responsive behavior
      resizeObserverRef.current = new ResizeObserver(() => {
        if (chartRef.current && chartContainerRef.current) {
          const newRect = chartContainerRef.current.getBoundingClientRect();
          if (newRect.width > 0 && newRect.height > 0) {
            chartRef.current.applyOptions({
              width: newRect.width,
              height: Math.max(newRect.height, 200),
            });
          }
        }
      });

      if (chartContainerRef.current) {
        resizeObserverRef.current.observe(chartContainerRef.current);
      }

    } catch (error) {
      console.error('Error creating chart:', error);
    }
  }, [data, height, isLoading, symbol, cleanupChart]);

  // Effect to create/update chart when data changes
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      createLightweightChart();
    }, 100); // Small delay to ensure DOM is ready

    return () => {
      clearTimeout(timeoutId);
    };
  }, [createLightweightChart]);

  // Cleanup on unmount
  useEffect(() => {
    return cleanupChart;
  }, [cleanupChart]);

  const containerStyle = {
    height: typeof height === 'string' ? height : `${height}px`,
    display: 'flex',
    flexDirection: 'column' as const,
    overflow: 'hidden' as const
  };

  if (isLoading) {
    return (
      <Paper sx={containerStyle}>
        <Box sx={{
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'column',
          gap: 2
        }}>
          <Typography variant="body2" color="text.secondary">
            Loading chart data for {symbol}...
          </Typography>
        </Box>
      </Paper>
    );
  }

  if (!data.length) {
    return (
      <Paper sx={containerStyle}>
        <Box sx={{
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'column',
          gap: 2
        }}>
          <Alert severity="warning" sx={{ mb: 2 }}>
            No chart data available for {symbol}
          </Alert>
          <Typography variant="body2" color="text.secondary">
            Please check the symbol or try again later.
          </Typography>
        </Box>
      </Paper>
    );
  }
  
  return (
    <Paper sx={containerStyle}>
      <Box
        sx={{
          px: 2,
          py: 1,
          borderBottom: 1,
          borderColor: 'divider',
          backgroundColor: 'background.default',
          minHeight: 40,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between'
        }}
      >
        <Typography variant="h6" component="div" sx={{ fontSize: '1rem' }}>
          {symbol} Chart
        </Typography>
        <Typography variant="caption" color="text.secondary">
          {_timeframe} • {data.length} points
        </Typography>
      </Box>
      <Box
        ref={chartContainerRef}
        sx={{
          flex: 1,
          width: '100%',
          minHeight: 200,
          position: 'relative',
        }}
      />
    </Paper>
  );
};

export default TradingChart;
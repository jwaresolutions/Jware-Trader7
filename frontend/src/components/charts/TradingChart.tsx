import React, { useEffect, useRef, useCallback } from 'react';
import { Paper, Typography, Box, Alert } from '@mui/material';
import { createChart, ColorType, Time, IChartApi } from 'lightweight-charts';
import { ChartDataPoint, IndicatorConfig } from '../../types/chart';
import TechnicalIndicatorsService from '../../services/technicalIndicators.ts';
import { getIndicatorDisplayInfo } from '../../utils/chartHeightCalculator.ts';

interface ChartInstance {
  chart: IChartApi;
  container: HTMLDivElement;
  indicators: string[];
}

interface TradingChartProps {
  symbol: string;
  data: ChartDataPoint[];
  _timeframe: string;
  isLoading?: boolean;
  height?: number | string;
  indicators?: IndicatorConfig[];
}

// Helper function to add main chart indicators (SMA, EMA)
const addMainChartIndicator = (chart: IChartApi, indicator: IndicatorConfig, ohlcvData: any[], chartData: any[]) => {
  const { close } = TechnicalIndicatorsService.extractOHLCVArrays(ohlcvData);
  
  switch (indicator.type) {
    case 'SMA':
      const smaData = TechnicalIndicatorsService.calculateSMA(close, indicator.parameters.period || 20);
      if (smaData.length > 0) {
        const smaSeries = chart.addLineSeries({
          color: indicator.visualization.color || '#2196f3',
          lineWidth: (indicator.visualization.lineWidth || 1) as any,
          title: `SMA(${indicator.parameters.period || 20})`,
        });
        const smaChartData = smaData.map((point, index) => ({
          time: chartData[chartData.length - smaData.length + index]?.time || point.time,
          value: point.value,
        }));
        smaSeries.setData(smaChartData);
      }
      break;
      
    case 'EMA':
      const emaData = TechnicalIndicatorsService.calculateEMA(close, indicator.parameters.period || 20);
      if (emaData.length > 0) {
        const emaSeries = chart.addLineSeries({
          color: indicator.visualization.color || '#ff9800',
          lineWidth: (indicator.visualization.lineWidth || 1) as any,
          title: `EMA(${indicator.parameters.period || 20})`,
        });
        const emaChartData = emaData.map((point, index) => ({
          time: chartData[chartData.length - emaData.length + index]?.time || point.time,
          value: point.value,
        }));
        emaSeries.setData(emaChartData);
      }
      break;
      
    default:
      console.warn(`Main chart indicator type ${indicator.type} not implemented yet`);
  }
};

// Helper function to create and populate sub-chart
const createSubChart = (
  container: HTMLDivElement,
  indicator: IndicatorConfig,
  ohlcvData: any[],
  chartData: any[],
  width: number,
  height: number
): IChartApi | null => {
  const { close } = TechnicalIndicatorsService.extractOHLCVArrays(ohlcvData);
  
  // Create sub-chart instance
  const subChart = createChart(container, {
    layout: {
      background: { type: ColorType.Solid, color: '#ffffff' },
      textColor: '#333',
    },
    width,
    height,
    grid: {
      vertLines: { color: '#e0e0e0' },
      horzLines: { color: '#e0e0e0' },
    },
    rightPriceScale: {
      borderColor: '#cccccc',
      scaleMargins: {
        top: 0.1,
        bottom: 0.1,
      },
    },
    timeScale: {
      borderColor: '#cccccc',
      timeVisible: false, // Hide time scale for sub-charts
      secondsVisible: false,
      rightOffset: 10,
      barSpacing: 8,
    },
    crosshair: {
      mode: 1,
    },
  });

  // Add indicator-specific series
  switch (indicator.type) {
    case 'RSI':
      const rsiData = TechnicalIndicatorsService.calculateRSI(close, indicator.parameters.period || 14);
      if (rsiData.length > 0) {
        const rsiSeries = subChart.addLineSeries({
          color: indicator.visualization.color || '#9c27b0',
          lineWidth: (indicator.visualization.lineWidth || 1) as any,
          title: `RSI(${indicator.parameters.period || 14})`,
        });
        
        // Configure RSI scale (0-100)
        subChart.priceScale('right').applyOptions({
          scaleMargins: {
            top: 0.1,
            bottom: 0.1,
          },
          autoScale: false,
          alignLabels: true,
        });
        
        const rsiChartData = rsiData.map((point, index) => ({
          time: chartData[chartData.length - rsiData.length + index]?.time || point.time,
          value: point.value,
        }));
        
        rsiSeries.setData(rsiChartData);
        
        console.log(`RSI sub-chart created with ${rsiChartData.length} data points`);
      }
      break;
      
    case 'MACD':
      const macdData = TechnicalIndicatorsService.calculateMACD(close, {
        fastPeriod: indicator.parameters.fastPeriod || 12,
        slowPeriod: indicator.parameters.slowPeriod || 26,
        signalPeriod: indicator.parameters.signalPeriod || 9
      });
      
      if (macdData.length > 0) {
        // MACD line
        const macdSeries = subChart.addLineSeries({
          color: indicator.visualization.color || '#2196f3',
          lineWidth: (indicator.visualization.lineWidth || 1) as any,
          title: 'MACD',
        });
        
        // Signal line
        const signalSeries = subChart.addLineSeries({
          color: '#ff9800',
          lineWidth: 1,
          title: 'Signal',
        });
        
        // Histogram
        const histogramSeries = subChart.addHistogramSeries({
          color: '#4caf50',
          priceFormat: {
            type: 'volume',
          },
        });
        
        const macdChartData = macdData.map((point, index) => ({
          time: chartData[chartData.length - macdData.length + index]?.time || point.time,
          value: point.MACD,
        }));
        
        const signalChartData = macdData.map((point, index) => ({
          time: chartData[chartData.length - macdData.length + index]?.time || point.time,
          value: point.signal,
        }));
        
        const histogramChartData = macdData.map((point, index) => ({
          time: chartData[chartData.length - macdData.length + index]?.time || point.time,
          value: point.histogram,
          color: point.histogram >= 0 ? '#4caf50' : '#f44336',
        }));
        
        macdSeries.setData(macdChartData);
        signalSeries.setData(signalChartData);
        histogramSeries.setData(histogramChartData);
        
        console.log(`MACD sub-chart created with ${macdChartData.length} data points`);
      }
      break;
      
    default:
      console.warn(`Sub-chart indicator type ${indicator.type} not implemented yet`);
      return null;
  }
  
  return subChart;
};

const TradingChart: React.FC<TradingChartProps> = ({
  symbol,
  data,
  _timeframe,
  isLoading = false,
  height = 400,
  indicators = [],
}) => {
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const mainChartRef = useRef<IChartApi | null>(null);
  const subChartsRef = useRef<ChartInstance[]>([]);
  const resizeObserverRef = useRef<ResizeObserver | null>(null);

  // Cleanup function
  const cleanupChart = useCallback(() => {
    // Cleanup main chart
    if (mainChartRef.current) {
      try {
        mainChartRef.current.remove();
      } catch (error) {
        console.warn('Main chart cleanup error (safe to ignore):', error);
      }
      mainChartRef.current = null;
    }
    
    // Cleanup sub-charts
    subChartsRef.current.forEach(({ chart }) => {
      try {
        chart.remove();
      } catch (error) {
        console.warn('Sub-chart cleanup error (safe to ignore):', error);
      }
    });
    subChartsRef.current = [];
    
    if (resizeObserverRef.current) {
      resizeObserverRef.current.disconnect();
      resizeObserverRef.current = null;
    }
  }, []);

  // Chart creation function with multi-pane support
  const createLightweightChart = useCallback(() => {
    if (!chartContainerRef.current || !data.length || isLoading) {
      return;
    }

    // Clean up existing charts
    cleanupChart();

    try {
      console.log(`🔧 Creating multi-pane chart for ${symbol} with ${data.length} data points`);
      console.log(`📊 Indicators received:`, indicators.map(ind => `${ind.type}(${ind.subChart ? 'sub' : 'main'})`));

      if (!chartContainerRef.current) return;

      // Get container dimensions
      const containerRect = chartContainerRef.current.getBoundingClientRect();
      const chartWidth = Math.max(containerRect.width || 400, 300);
      
      // Use natural height distribution - simpler approach
      const indicatorInfo = getIndicatorDisplayInfo(indicators);
      const subChartIndicators = indicatorInfo.subChartIndicators;
      const mainChartIndicators = indicatorInfo.mainChartIndicators;
      
      // Natural height distribution based on available space
      const availableHeight = typeof height === 'number' ? height - 80 : 400; // Reserve 80px for chart header
      const subChartCount = subChartIndicators.length;
      
      // Main chart gets 70% of space when there are sub-charts, otherwise 100%
      const mainChartRatio = subChartCount > 0 ? 0.7 : 1.0;
      const subChartRatio = subChartCount > 0 ? 0.3 / subChartCount : 0;
      
      const mainChartHeight = Math.floor(availableHeight * mainChartRatio);
      const subChartHeight = subChartCount > 0 ? Math.floor(availableHeight * subChartRatio) : 0;
      
      console.log(`Natural sizing: Main=${mainChartHeight}px (${Math.round(mainChartRatio * 100)}%), Sub=${subChartHeight}px each (${subChartCount} charts)`);

      // Clear container and create layout
      chartContainerRef.current.innerHTML = '';
      
      // Create main chart container - completely isolated
      const mainChartContainer = document.createElement('div');
      mainChartContainer.style.width = '100%';
      mainChartContainer.style.height = `${mainChartHeight}px`;
      mainChartContainer.style.minHeight = `${mainChartHeight}px`;
      mainChartContainer.style.maxHeight = `${mainChartHeight}px`;
      mainChartContainer.style.position = 'relative';
      mainChartContainer.style.flexShrink = '0';
      mainChartContainer.style.flexGrow = '0';
      mainChartContainer.style.overflow = 'hidden';
      mainChartContainer.style.zIndex = '1';
      mainChartContainer.style.backgroundColor = '#ffffff';
      chartContainerRef.current.appendChild(mainChartContainer);

      // Create main chart
      const mainChart = createChart(mainChartContainer, {
        layout: {
          background: { type: ColorType.Solid, color: '#ffffff' },
          textColor: '#333',
        },
        width: chartWidth,
        height: mainChartHeight,
        grid: {
          vertLines: { color: '#e0e0e0' },
          horzLines: { color: '#e0e0e0' },
        },
        rightPriceScale: {
          borderColor: '#cccccc',
          scaleMargins: {
            top: 0.1,
            bottom: 0.1,
          },
        },
        timeScale: {
          borderColor: '#cccccc',
          timeVisible: indicatorInfo.subChart === 0, // Only show time on main chart if no sub-charts
          secondsVisible: false,
          rightOffset: 10,
          barSpacing: 8,
        },
        crosshair: {
          mode: 1,
        },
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
        .sort((a, b) => Number(a.time) - Number(b.time));

      // Add candlestick series to main chart
      const candlestickSeries = mainChart.addCandlestickSeries({
        upColor: '#4caf50',
        downColor: '#f44336',
        borderDownColor: '#f44336',
        borderUpColor: '#4caf50',
        wickDownColor: '#f44336',
        wickUpColor: '#4caf50',
      });

      // Set candlestick data
      if (chartData.length > 0) {
        candlestickSeries.setData(chartData);
        mainChart.timeScale().fitContent();
        console.log('Main chart data set successfully');
      } else {
        console.error('No valid chart data after processing');
        return;
      }

      // Add volume series to main chart if available
      const hasVolumeData = data.some(point => point.volume && point.volume > 0);
      if (hasVolumeData) {
        const volumeSeries = mainChart.addHistogramSeries({
          color: '#26a69a',
          priceFormat: {
            type: 'volume',
          },
          priceScaleId: 'volume',
        });
        
        mainChart.priceScale('volume').applyOptions({
          scaleMargins: {
            top: 0.7,
            bottom: 0,
          },
        });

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

      // Add main chart indicators (SMA, EMA, etc.)
      if (mainChartIndicators.length > 0) {
        const ohlcvData = data.map(point => ({
          open: point.open,
          high: point.high,
          low: point.low,
          close: point.close,
          volume: point.volume || 0
        }));

        mainChartIndicators.forEach(indicator => {
          try {
            addMainChartIndicator(mainChart, indicator, ohlcvData, chartData);
            console.log(`Added main chart indicator: ${indicator.type}`);
          } catch (error) {
            console.error(`Error adding main chart indicator ${indicator.type}:`, error);
          }
        });
      }

      mainChartRef.current = mainChart;

      // Create sub-charts
      if (subChartIndicators.length > 0) {
        const ohlcvData = data.map(point => ({
          open: point.open,
          high: point.high,
          low: point.low,
          close: point.close,
          volume: point.volume || 0
        }));

        subChartIndicators.forEach((indicator, index) => {
          try {
            // Create sub-chart container - completely isolated from main chart
            const subChartContainer = document.createElement('div');
            subChartContainer.style.width = '100%';
            subChartContainer.style.height = `${subChartHeight}px`;
            subChartContainer.style.minHeight = `${subChartHeight}px`;
            subChartContainer.style.maxHeight = `${subChartHeight}px`;
            subChartContainer.style.position = 'relative';
            subChartContainer.style.flexShrink = '0';
            subChartContainer.style.flexGrow = '0';
            subChartContainer.style.overflow = 'hidden';
            subChartContainer.style.borderTop = '1px solid #e0e0e0';
            subChartContainer.style.backgroundColor = '#fafafa';
            subChartContainer.style.zIndex = '2';
            subChartContainer.style.marginTop = '2px'; // Small gap to prevent visual overlap
            chartContainerRef.current?.appendChild(subChartContainer);

            // Create sub-chart
            const subChart = createSubChart(
              subChartContainer,
              indicator,
              ohlcvData,
              chartData,
              chartWidth,
              subChartHeight
            );

            if (subChart) {
              // Sync time scales
              mainChart.timeScale().subscribeVisibleTimeRangeChange(() => {
                const timeRange = mainChart.timeScale().getVisibleRange();
                if (timeRange) {
                  subChart.timeScale().setVisibleRange(timeRange);
                }
              });

              subChart.timeScale().subscribeVisibleTimeRangeChange(() => {
                const timeRange = subChart.timeScale().getVisibleRange();
                if (timeRange) {
                  mainChart.timeScale().setVisibleRange(timeRange);
                }
              });

              // Show time scale on last sub-chart only
              if (index === subChartIndicators.length - 1) {
                subChart.applyOptions({
                  timeScale: {
                    timeVisible: true,
                  },
                });
              }

              subChartsRef.current.push({
                chart: subChart,
                container: subChartContainer,
                indicators: [indicator.type],
              });

              console.log(`Created sub-chart for ${indicator.type}`);
            }
          } catch (error) {
            console.error(`Error creating sub-chart for ${indicator.type}:`, error);
          }
        });
      }

      // Set up resize observer
      resizeObserverRef.current = new ResizeObserver(() => {
        if (chartContainerRef.current) {
          const newRect = chartContainerRef.current.getBoundingClientRect();
          const newWidth = newRect.width;
          
          if (newWidth > 0) {
            // Resize main chart
            if (mainChartRef.current) {
              mainChartRef.current.applyOptions({
                width: newWidth,
              });
            }
            
            // Resize sub-charts
            subChartsRef.current.forEach(({ chart }) => {
              chart.applyOptions({
                width: newWidth,
              });
            });
          }
        }
      });

      if (chartContainerRef.current) {
        resizeObserverRef.current.observe(chartContainerRef.current);
      }

    } catch (error) {
      console.error('Error creating multi-pane chart:', error);
    }
  }, [data, height, isLoading, symbol, cleanupChart, indicators]);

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
    minHeight: typeof height === 'string' ? height : `${height}px`,
    display: 'flex',
    flexDirection: 'column' as const,
    position: 'relative' as const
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
          display: 'flex',
          flexDirection: 'column',
          overflow: 'auto', // Allow scrolling if content exceeds container
        }}
      />
    </Paper>
  );
};

export default TradingChart;
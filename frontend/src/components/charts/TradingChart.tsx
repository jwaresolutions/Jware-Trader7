import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  createChart,
  IChartApi,
  ISeriesApi,
  CandlestickData,
  LineData,
  Time,
  ColorType,
  CrosshairMode,
  LineStyle,
  PriceScaleMode
} from 'lightweight-charts';
import { Box, Paper, CircularProgress, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { CalculatedIndicators } from '../../hooks/useIndicators';
import { AllIndicatorSettings } from './IndicatorPanel';

export interface ChartDataPoint {
  time: Time;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
}

interface TradingChartProps {
  symbol: string;
  data: ChartDataPoint[];
  timeframe: string;
  isLoading?: boolean;
  height?: number;
  onCrosshairMove?: (param: any) => void;
  onTimeRangeChange?: (timeRange: { from: Time; to: Time }) => void;
  indicators?: CalculatedIndicators;
  indicatorSettings?: AllIndicatorSettings;
}

const TradingChart: React.FC<TradingChartProps> = ({
  symbol,
  data,
  timeframe,
  isLoading = false,
  height = 400,
  onCrosshairMove,
  onTimeRangeChange,
  indicators,
  indicatorSettings
}) => {
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const candlestickSeriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null);
  const volumeSeriesRef = useRef<ISeriesApi<'Histogram'> | null>(null);
  const indicatorSeriesRef = useRef<Map<string, ISeriesApi<'Line'>>>(new Map());
  const theme = useTheme();
  const [chartReady, setChartReady] = useState(false);

  // Chart configuration based on theme
  const getChartOptions = useCallback(() => ({
    layout: {
      background: {
        type: ColorType.Solid,
        color: theme.palette.mode === 'dark' ? '#1a1a1a' : '#ffffff'
      },
      textColor: theme.palette.text.primary,
      fontFamily: theme.typography.fontFamily,
    },
    grid: {
      vertLines: {
        color: theme.palette.mode === 'dark' ? '#2a2a2a' : '#e0e0e0',
        style: LineStyle.Dotted,
      },
      horzLines: {
        color: theme.palette.mode === 'dark' ? '#2a2a2a' : '#e0e0e0',
        style: LineStyle.Dotted,
      },
    },
    crosshair: {
      mode: CrosshairMode.Normal,
      vertLine: {
        color: theme.palette.primary.main,
        style: LineStyle.Dashed,
      },
      horzLine: {
        color: theme.palette.primary.main,
        style: LineStyle.Dashed,
      },
    },
    rightPriceScale: {
      borderColor: theme.palette.divider,
      scaleMargins: {
        top: 0.1,
        bottom: 0.2,
      },
    },
    timeScale: {
      borderColor: theme.palette.divider,
      timeVisible: true,
      secondsVisible: timeframe === '1m' || timeframe === '5m',
    },
    handleScroll: {
      mouseWheel: true,
      pressedMouseMove: true,
      horzTouchDrag: true,
      vertTouchDrag: true,
    },
    handleScale: {
      axisPressedMouseMove: true,
      mouseWheel: true,
      pinch: true,
    },
  }), [theme, timeframe]);

  // Initialize chart
  useEffect(() => {
    if (!chartContainerRef.current) return;

    const chart = createChart(chartContainerRef.current, {
      width: chartContainerRef.current.clientWidth,
      height,
      ...getChartOptions(),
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

    // Add volume series
    const volumeSeries = chart.addHistogramSeries({
      color: theme.palette.mode === 'dark' ? '#363c4e' : '#e0e3eb',
      priceFormat: {
        type: 'volume',
      },
      priceScaleId: 'volume',
    });

    // Configure volume price scale
    chart.priceScale('volume').applyOptions({
      scaleMargins: {
        top: 0.8,
        bottom: 0,
      },
    });

    chartRef.current = chart;
    candlestickSeriesRef.current = candlestickSeries;
    volumeSeriesRef.current = volumeSeries;

    // Event listeners
    if (onCrosshairMove) {
      chart.subscribeCrosshairMove(onCrosshairMove);
    }

    if (onTimeRangeChange) {
      chart.timeScale().subscribeVisibleTimeRangeChange((timeRange) => {
        if (timeRange) {
          onTimeRangeChange(timeRange);
        }
      });
    }

    setChartReady(true);

    // Cleanup
    return () => {
      if (chartRef.current) {
        chartRef.current.remove();
        chartRef.current = null;
        candlestickSeriesRef.current = null;
        volumeSeriesRef.current = null;
        indicatorSeriesRef.current.clear();
        setChartReady(false);
      }
    };
  }, [height, getChartOptions, onCrosshairMove, onTimeRangeChange, theme.palette.mode]);

  // Update indicators
  useEffect(() => {
    if (!chartReady || !chartRef.current || !indicators || !indicatorSettings) {
      return;
    }

    try {
      // Clear existing indicator series
      indicatorSeriesRef.current.forEach((series) => {
        chartRef.current?.removeSeries(series);
      });
      indicatorSeriesRef.current.clear();

      // Add enabled overlay indicators (SMA, EMA, Bollinger Bands)
      Object.entries(indicators).forEach(([key, indicatorData]) => {
        const settings = indicatorSettings[key as keyof AllIndicatorSettings];
        if (!settings?.enabled || !indicatorData || indicatorData.length === 0) {
          return;
        }

        const color = settings.color || '#2196f3';

        switch (key) {
          case 'sma20':
          case 'sma50':
          case 'ema12':
          case 'ema26':
          case 'rsi':
          case 'atr':
          case 'obv':
            {
              const lineData = (indicatorData as Array<{ time: number; value: number }>)
                .map(point => ({
                  time: point.time as Time,
                  value: point.value
                }));
              
              const series = chartRef.current!.addLineSeries({
                color,
                title: key.toUpperCase(),
                priceScaleId: key === 'rsi' ? 'rsi' : 'right',
                ...(key === 'rsi' && {
                  autoscaleInfoProvider: () => ({
                    priceRange: { minValue: 0, maxValue: 100 }
                  })
                })
              });

              series.setData(lineData);
              indicatorSeriesRef.current.set(key, series);
            }
            break;

          case 'bollingerBands':
            {
              const bbData = indicatorData as Array<{ time: number; upper: number; middle: number; lower: number }>;
              
              // Upper band
              const upperSeries = chartRef.current!.addLineSeries({
                color,
                title: 'BB Upper',
                lineStyle: LineStyle.Dotted
              });
              upperSeries.setData(bbData.map(point => ({
                time: point.time as Time,
                value: point.upper
              })));
              indicatorSeriesRef.current.set(`${key}_upper`, upperSeries);

              // Middle band (SMA)
              const middleSeries = chartRef.current!.addLineSeries({
                color,
                title: 'BB Middle'
              });
              middleSeries.setData(bbData.map(point => ({
                time: point.time as Time,
                value: point.middle
              })));
              indicatorSeriesRef.current.set(`${key}_middle`, middleSeries);

              // Lower band
              const lowerSeries = chartRef.current!.addLineSeries({
                color,
                title: 'BB Lower',
                lineStyle: LineStyle.Dotted
              });
              lowerSeries.setData(bbData.map(point => ({
                time: point.time as Time,
                value: point.lower
              })));
              indicatorSeriesRef.current.set(`${key}_lower`, lowerSeries);
            }
            break;

          case 'macd':
            {
              const macdData = indicatorData as Array<{ time: number; MACD: number; signal: number; histogram: number }>;
              
              // MACD line
              const macdSeries = chartRef.current!.addLineSeries({
                color,
                title: 'MACD',
                priceScaleId: 'macd'
              });
              macdSeries.setData(macdData.map(point => ({
                time: point.time as Time,
                value: point.MACD
              })));
              indicatorSeriesRef.current.set(`${key}_macd`, macdSeries);

              // Signal line
              const signalSeries = chartRef.current!.addLineSeries({
                color: '#ff9800',
                title: 'Signal',
                priceScaleId: 'macd'
              });
              signalSeries.setData(macdData.map(point => ({
                time: point.time as Time,
                value: point.signal
              })));
              indicatorSeriesRef.current.set(`${key}_signal`, signalSeries);
            }
            break;

          case 'stochastic':
            {
              const stochData = indicatorData as Array<{ time: number; k: number; d: number }>;
              
              // %K line
              const kSeries = chartRef.current!.addLineSeries({
                color,
                title: '%K',
                priceScaleId: 'stochastic',
                autoscaleInfoProvider: () => ({
                  priceRange: { minValue: 0, maxValue: 100 }
                })
              });
              kSeries.setData(stochData.map(point => ({
                time: point.time as Time,
                value: point.k
              })));
              indicatorSeriesRef.current.set(`${key}_k`, kSeries);

              // %D line
              const dSeries = chartRef.current!.addLineSeries({
                color: '#ff9800',
                title: '%D',
                priceScaleId: 'stochastic',
                autoscaleInfoProvider: () => ({
                  priceRange: { minValue: 0, maxValue: 100 }
                })
              });
              dSeries.setData(stochData.map(point => ({
                time: point.time as Time,
                value: point.d
              })));
              indicatorSeriesRef.current.set(`${key}_d`, dSeries);
            }
            break;
        }
      });

    } catch (error) {
      console.error('Error updating indicators:', error);
    }
  }, [chartReady, indicators, indicatorSettings]);

  // Update chart data
  useEffect(() => {
    if (!chartReady || !candlestickSeriesRef.current || !volumeSeriesRef.current || !data.length) {
      return;
    }

    try {
      // Prepare candlestick data
      const candlestickData: CandlestickData[] = data.map(point => ({
        time: point.time,
        open: point.open,
        high: point.high,
        low: point.low,
        close: point.close,
      }));

      // Prepare volume data
      const volumeData = data
        .filter(point => point.volume !== undefined)
        .map(point => ({
          time: point.time,
          value: point.volume!,
          color: point.close >= point.open ? '#4caf5080' : '#f4433680',
        }));

      // Set data to series
      candlestickSeriesRef.current.setData(candlestickData);
      if (volumeData.length > 0) {
        volumeSeriesRef.current.setData(volumeData);
      }

      // Auto-fit content
      chartRef.current?.timeScale().fitContent();
    } catch (error) {
      console.error('Error updating chart data:', error);
    }
  }, [data, chartReady]);

  // Handle resize
  useEffect(() => {
    const handleResize = () => {
      if (chartRef.current && chartContainerRef.current) {
        chartRef.current.applyOptions({
          width: chartContainerRef.current.clientWidth,
        });
      }
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Update chart theme when theme changes
  useEffect(() => {
    if (chartRef.current) {
      chartRef.current.applyOptions(getChartOptions());
    }
  }, [getChartOptions]);

  if (isLoading) {
    return (
      <Paper 
        sx={{ 
          height, 
          display: 'flex', 
          alignItems: 'center', 
          justifyContent: 'center',
          flexDirection: 'column',
          gap: 2
        }}
      >
        <CircularProgress />
        <Typography variant="body2" color="text.secondary">
          Loading chart data for {symbol}...
        </Typography>
      </Paper>
    );
  }

  if (!data.length) {
    return (
      <Paper 
        sx={{ 
          height, 
          display: 'flex', 
          alignItems: 'center', 
          justifyContent: 'center' 
        }}
      >
        <Typography variant="body1" color="text.secondary">
          No chart data available for {symbol}
        </Typography>
      </Paper>
    );
  }

  return (
    <Box>
      <Typography variant="h6" gutterBottom>
        {symbol} - {timeframe}
      </Typography>
      <Paper 
        ref={chartContainerRef} 
        sx={{ 
          height, 
          width: '100%',
          overflow: 'hidden',
          border: `1px solid ${theme.palette.divider}`,
        }} 
      />
    </Box>
  );
};

export default TradingChart;
import React, { useEffect, useRef, useState } from 'react';
import { createChart, IChartApi, ColorType, Time } from 'lightweight-charts';
import { Box, Paper, CircularProgress, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';

export interface ChartDataPoint {
  time: Time;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
}

interface WorkingTradingChartProps {
  symbol: string;
  data: ChartDataPoint[];
  timeframe: string;
  isLoading?: boolean;
  height?: number;
}

const WorkingTradingChart: React.FC<WorkingTradingChartProps> = ({
  symbol,
  data,
  timeframe,
  isLoading = false,
  height = 400,
}) => {
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const theme = useTheme();
  const [chartReady, setChartReady] = useState(false);

  useEffect(() => {
    if (!chartContainerRef.current) return;

    try {
      const chart = createChart(chartContainerRef.current, {
        layout: {
          background: { 
            type: ColorType.Solid, 
            color: theme.palette.mode === 'dark' ? '#1a1a1a' : '#ffffff' 
          },
          textColor: theme.palette.text.primary,
        },
        width: chartContainerRef.current.clientWidth,
        height: height - 50,
        grid: {
          vertLines: { color: theme.palette.mode === 'dark' ? '#2a2a2a' : '#e0e0e0' },
          horzLines: { color: theme.palette.mode === 'dark' ? '#2a2a2a' : '#e0e0e0' },
        },
        rightPriceScale: {
          borderColor: theme.palette.divider,
        },
        timeScale: {
          borderColor: theme.palette.divider,
          timeVisible: true,
          secondsVisible: false,
        },
      });

      // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const candlestickSeries = chart.addCandlestickSeries({
        upColor: '#4caf50',
        downColor: '#f44336',
        borderDownColor: '#f44336',
        borderUpColor: '#4caf50',
        wickDownColor: '#f44336',
        wickUpColor: '#4caf50',
      });

      chartRef.current = chart;
      setChartReady(true);

      // Handle resize
      const handleResize = () => {
        if (chartContainerRef.current && chart) {
          chart.applyOptions({
            width: chartContainerRef.current.clientWidth,
          });
        }
      };

      window.addEventListener('resize', handleResize);

      return () => {
        window.removeEventListener('resize', handleResize);
        if (chartRef.current) {
          chartRef.current.remove();
          chartRef.current = null;
          setChartReady(false);
        }
      };
    } catch (error) {
      console.error('Error initializing chart:', error);
    }
  }, [height, theme]);

  // Update chart data
  useEffect(() => {
    if (!chartReady || !chartRef.current || !data.length) {
      return;
    }

    try {
      const candlestickSeries = chartRef.current.addCandlestickSeries({
        upColor: '#4caf50',
        downColor: '#f44336',
        borderDownColor: '#f44336',
        borderUpColor: '#4caf50',
        wickDownColor: '#f44336',
        wickUpColor: '#4caf50',
      });

      // Convert data to the format expected by lightweight-charts
      const chartData = data.map(point => ({
        time: point.time as Time,
        open: point.open,
        high: point.high,
        low: point.low,
        close: point.close,
      }));

      candlestickSeries.setData(chartData);
      chartRef.current.timeScale().fitContent();
      
      // Use the series reference to ensure it's not unused
      if (candlestickSeries) {
        console.debug('Candlestick series initialized successfully');
      }
    } catch (error) {
      console.error('Error updating chart data:', error);
    }
  }, [data, chartReady]);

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
          height: height - 50, 
          width: '100%',
          border: `1px solid ${theme.palette.divider}`,
        }} 
      />
    </Box>
  );
};

export default WorkingTradingChart;
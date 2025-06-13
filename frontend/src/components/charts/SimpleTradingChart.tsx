import React, { useEffect, useRef } from 'react';
import { Paper, Typography, Box } from '@mui/material';
import { createChart, ColorType, Time } from 'lightweight-charts';

interface SimpleTradingChartProps {
  symbol: string;
  data: Array<{
    time: number;
    open: number;
    high: number;
    low: number;
    close: number;
    volume?: number;
  }>;
  height?: number;
}

const SimpleTradingChart: React.FC<SimpleTradingChartProps> = ({
  symbol,
  data,
  height = 400,
}) => {
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<any>(null);

  useEffect(() => {
    let mounted = true;

    const createLightweightChart = () => {
      if (!chartContainerRef.current || !data.length || !mounted) {
        return;
      }

      try {
        // Clean up existing chart
        if (chartRef.current) {
          chartRef.current.remove();
          chartRef.current = null;
        }

        console.log(`Creating simple chart for ${symbol} with ${data.length} data points`);

        // Container should exist at this point
        if (!mounted || !chartContainerRef.current) return;

        // Get container dimensions
        const containerRect = chartContainerRef.current.getBoundingClientRect();
        const chartWidth = Math.max(containerRect.width || 400, 300);
        const chartHeight = Math.max(height - 80, 200);

        console.log(`Chart dimensions: ${chartWidth}x${chartHeight}`);

        // Create chart with minimal configuration
        const chart = createChart(chartContainerRef.current, {
          layout: {
            background: { type: ColorType.Solid, color: '#ffffff' },
            textColor: '#333333',
          },
          width: chartWidth,
          height: chartHeight,
          grid: {
            vertLines: { color: '#f0f0f0' },
            horzLines: { color: '#f0f0f0' },
          },
          rightPriceScale: {
            borderColor: '#cccccc',
          },
          timeScale: {
            borderColor: '#cccccc',
            timeVisible: true,
            secondsVisible: false,
          },
        });

        // Add candlestick series
        const candlestickSeries = chart.addCandlestickSeries({
          upColor: '#26a69a',
          downColor: '#ef5350',
          borderDownColor: '#ef5350',
          borderUpColor: '#26a69a',
          wickDownColor: '#ef5350',
          wickUpColor: '#26a69a',
        });

        // Process data - ensure proper format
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
            point.high >= point.low
          )
          .map(point => ({
            time: point.time as Time,
            open: point.open,
            high: point.high,
            low: point.low,
            close: point.close,
          }))
          .sort((a, b) => Number(a.time) - Number(b.time));

        console.log(`Processed ${chartData.length} valid data points:`, {
          first: chartData[0],
          last: chartData[chartData.length - 1]
        });

        if (chartData.length > 0) {
          candlestickSeries.setData(chartData);
          chart.timeScale().fitContent();
          console.log('Chart data set successfully');
        } else {
          console.error('No valid chart data after processing');
        }

        chartRef.current = chart;

        // Handle resize
        const handleResize = () => {
          if (chartRef.current && chartContainerRef.current) {
            const newRect = chartContainerRef.current.getBoundingClientRect();
            chartRef.current.applyOptions({
              width: Math.max(newRect.width, 300),
              height: Math.max(newRect.height, 200),
            });
          }
        };

        window.addEventListener('resize', handleResize);

        return () => {
          window.removeEventListener('resize', handleResize);
        };

      } catch (error) {
        console.error('Error creating simple chart:', error);
      }
    };

    createLightweightChart();

    return () => {
      mounted = false;
      if (chartRef.current) {
        try {
          chartRef.current.remove();
        } catch (error) {
          console.warn('Chart cleanup error:', error);
        }
        chartRef.current = null;
      }
    };
  }, [data, height, symbol]);

  if (!data.length) {
    return (
      <Paper
        sx={{
          height,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Typography variant="body1" color="text.secondary">
          No data available for {symbol}
        </Typography>
      </Paper>
    );
  }

  return (
    <Paper sx={{ height, display: 'flex', flexDirection: 'column' }}>
      <Box
        sx={{
          px: 2,
          py: 1,
          borderBottom: 1,
          borderColor: 'divider',
          display: 'flex',
          alignItems: 'center',
          minHeight: 40,
        }}
      >
        <Typography variant="h6" sx={{ fontSize: '1rem' }}>
          {symbol} - Simple Chart ({data.length} points)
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

export default SimpleTradingChart;
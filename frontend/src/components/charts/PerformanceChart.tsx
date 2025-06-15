import React, { useEffect, useRef } from 'react';
import { createChart, ColorType, IChartApi, ISeriesApi } from 'lightweight-charts';
import { Box, Typography, Card, CardContent } from '@mui/material';

interface PerformanceChartProps {
  data: Array<[string, number]>;
  title: string;
  height?: number;
  color?: string;
  showVolume?: boolean;
  type?: 'line' | 'area' | 'histogram';
}

const PerformanceChart: React.FC<PerformanceChartProps> = ({
  data,
  title,
  height = 400,
  color = '#2196f3',
  showVolume = false,
  type = 'line'
}) => {
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<ISeriesApi<any> | null>(null);

  useEffect(() => {
    if (!chartContainerRef.current) return;

    // Create chart
    const chart = createChart(chartContainerRef.current, {
      layout: {
        background: { type: ColorType.Solid, color: 'transparent' },
        textColor: '#333',
      },
      width: chartContainerRef.current.clientWidth,
      height: height,
      grid: {
        vertLines: {
          color: '#f0f0f0',
        },
        horzLines: {
          color: '#f0f0f0',
        },
      },
      crosshair: {
        mode: 1,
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

    chartRef.current = chart;

    // Create series based on type
    let series;
    if (type === 'area') {
      series = chart.addAreaSeries({
        lineColor: color,
        topColor: color + '40',
        bottomColor: color + '00',
        lineWidth: 2,
      });
    } else if (type === 'histogram') {
      series = chart.addHistogramSeries({
        color: color,
        priceFormat: {
          type: 'volume',
        },
      });
    } else {
      series = chart.addLineSeries({
        color: color,
        lineWidth: 2,
      });
    }

    seriesRef.current = series;

    // Convert data to lightweight-charts format
    const formattedData = data.map(([timestamp, value]) => ({
      time: new Date(timestamp).getTime() / 1000,
      value: value
    }));

    series.setData(formattedData);

    // Handle resize
    const handleResize = () => {
      if (chartContainerRef.current && chartRef.current) {
        chartRef.current.applyOptions({
          width: chartContainerRef.current.clientWidth,
        });
      }
    };

    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      if (chartRef.current) {
        chartRef.current.remove();
      }
    };
  }, [data, height, color, type, showVolume]);

  // Update data when props change
  useEffect(() => {
    if (seriesRef.current) {
      const formattedData = data.map(([timestamp, value]) => ({
        time: new Date(timestamp).getTime() / 1000,
        value: value
      }));
      seriesRef.current.setData(formattedData);
    }
  }, [data]);

  return (
    <Card>
      <CardContent>
        <Typography variant="h6" gutterBottom>
          {title}
        </Typography>
        <Box ref={chartContainerRef} sx={{ width: '100%', height: `${height}px` }} />
      </CardContent>
    </Card>
  );
};

export { PerformanceChart };
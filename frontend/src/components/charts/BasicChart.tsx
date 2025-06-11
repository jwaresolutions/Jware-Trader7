import React, { useEffect, useRef } from 'react';
import { createChart, ColorType, Time } from 'lightweight-charts';
import { Box, Paper, Typography } from '@mui/material';

interface BasicChartProps {
  symbol: string;
  height?: number;
}

const BasicChart: React.FC<BasicChartProps> = ({ symbol, height = 400 }) => {
  const chartContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!chartContainerRef.current) return;

    const chart = createChart(chartContainerRef.current, {
      layout: {
        background: { type: ColorType.Solid, color: 'white' },
        textColor: 'black',
      },
      width: chartContainerRef.current.clientWidth,
      height: height - 50,
    });

    const candlestickSeries = chart.addCandlestickSeries({
      upColor: '#26a69a',
      downColor: '#ef5350',
      borderVisible: false,
      wickUpColor: '#26a69a',
      wickDownColor: '#ef5350',
    });

    // Add sample data
    const sampleData = [
      { time: '2023-12-22' as Time, open: 75.16, high: 82.84, low: 36.16, close: 45.12 },
      { time: '2023-12-23' as Time, open: 45.12, high: 53.90, low: 45.12, close: 48.09 },
      { time: '2023-12-24' as Time, open: 60.71, high: 60.71, low: 53.39, close: 59.29 },
      { time: '2023-12-25' as Time, open: 68.26, high: 68.26, low: 59.04, close: 60.50 },
      { time: '2023-12-26' as Time, open: 67.71, high: 105.85, low: 66.67, close: 91.04 },
      { time: '2023-12-27' as Time, open: 91.04, high: 121.40, low: 82.70, close: 111.40 },
      { time: '2023-12-28' as Time, open: 111.51, high: 142.83, low: 103.34, close: 131.25 },
      { time: '2023-12-29' as Time, open: 131.33, high: 151.17, low: 77.68, close: 96.43 },
      { time: '2023-12-30' as Time, open: 106.33, high: 110.20, low: 90.39, close: 98.10 },
    ];

    candlestickSeries.setData(sampleData);
    chart.timeScale().fitContent();

    return () => {
      chart.remove();
    };
  }, [height]);

  return (
    <Box>
      <Typography variant="h6" gutterBottom>
        {symbol} - Basic Chart Test
      </Typography>
      <Paper 
        ref={chartContainerRef}
        sx={{ 
          height: height - 50, 
          width: '100%',
          border: '1px solid #ddd'
        }} 
      />
    </Box>
  );
};

export default BasicChart;
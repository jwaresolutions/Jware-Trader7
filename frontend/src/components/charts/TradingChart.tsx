import React from 'react';
import { Paper, Typography } from '@mui/material';
import { ChartDataPoint } from '../../types/chart';

interface TradingChartProps {
  symbol: string;
  data: ChartDataPoint[];
  _timeframe: string;
  isLoading?: boolean;
  height?: number;
}

const TradingChart: React.FC<TradingChartProps> = ({
  symbol,
  data,
  _timeframe,
  isLoading = false,
  height = 400,
}) => {
  // Hooks must be called at the top
  const chartContainerRef = React.useRef<HTMLDivElement>(null);
  const chartRef = React.useRef<any>(null);
  
  React.useEffect(() => {
    if (chartRef.current) {
      chartRef.current.remove();
      chartRef.current = null;
    }
    
    if (!chartContainerRef.current || !data.length || isLoading) return;
    
    let isMounted = true;
    
    import('lightweight-charts').then(({ createChart, ColorType }) => {
      if (!isMounted || !chartContainerRef.current || chartRef.current) return;
      
      const chart = createChart(chartContainerRef.current, {
        layout: {
          background: { type: ColorType.Solid, color: '#ffffff' },
          textColor: '#333',
        },
        width: chartContainerRef.current.clientWidth,
        height: height - 60,
        grid: {
          vertLines: { color: '#e0e0e0' },
          horzLines: { color: '#e0e0e0' },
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

      const candlestickSeries = chart.addCandlestickSeries({
        upColor: '#4caf50',
        downColor: '#f44336',
        borderDownColor: '#f44336',
        borderUpColor: '#4caf50',
        wickDownColor: '#f44336',
        wickUpColor: '#4caf50',
      });

      // Convert data to chart format
      const chartData = data.map(point => ({
        time: point.time,
        open: point.open,
        high: point.high,
        low: point.low,
        close: point.close,
      }));

      console.log('TradingChart rendering chart with', chartData.length, 'points for', symbol);
      candlestickSeries.setData(chartData);
      chart.timeScale().fitContent();
      
      chartRef.current = chart;
      
      const handleResize = () => {
        if (chartContainerRef.current && chart) {
          chart.applyOptions({
            width: chartContainerRef.current.clientWidth,
          });
        }
      };

      window.addEventListener('resize', handleResize);

    }).catch(error => {
      console.error('Error importing lightweight-charts:', error);
    });

    return () => {
      isMounted = false;
      if (chartRef.current) {
        chartRef.current.remove();
        chartRef.current = null;
      }
    };
  }, [data, height, isLoading, symbol]);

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
    <Paper sx={{ height, display: 'flex', flexDirection: 'column' }}>
      <Typography variant="h6" sx={{ p: 1, borderBottom: 1, borderColor: 'divider' }}>
        {symbol}
      </Typography>
      <div
        ref={chartContainerRef}
        style={{
          flex: 1,
          width: '100%',
        }}
      />
    </Paper>
  );
};

export default TradingChart;
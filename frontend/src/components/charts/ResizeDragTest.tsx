import React, { useState, useCallback } from 'react';
import { Box, Typography, Paper, Button } from '@mui/material';
import { ChartConfig, MarketType, TimeframeOption, AggregationType } from '../../types/chart';
import ChartGrid from './ChartGrid.tsx';

const ResizeDragTest: React.FC = () => {
  const [charts, setCharts] = useState<ChartConfig[]>([]);
  const [columns, setColumns] = useState(2);

  const handleAddChart = useCallback(() => {
    const newChart: ChartConfig = {
      id: `chart-${Date.now()}`,
      symbol: 'AAPL',
      market: 'NASDAQ' as MarketType,
      timeframe: '1hour' as TimeframeOption,
      aggregation: 'time' as AggregationType,
      indicators: [],
      isFullscreen: false,
    };
    setCharts(prev => [...prev, newChart]);
  }, []);

  const handleRemoveChart = useCallback((chartId: string) => {
    setCharts(prev => prev.filter(chart => chart.id !== chartId));
  }, []);

  const handleUpdateChart = useCallback((chartId: string, updates: Partial<ChartConfig>) => {
    setCharts(prev => prev.map(chart => 
      chart.id === chartId ? { ...chart, ...updates } : chart
    ));
  }, []);

  const handleColumnsChange = useCallback((newColumns: number) => {
    setColumns(newColumns);
  }, []);

  const addMultipleCharts = useCallback(() => {
    const symbols = ['AAPL', 'GOOGL', 'MSFT', 'TSLA'];
    const newCharts = symbols.map(symbol => ({
      id: `chart-${symbol}-${Date.now()}`,
      symbol,
      market: 'NASDAQ' as MarketType,
      timeframe: '1hour' as TimeframeOption,
      aggregation: 'time' as AggregationType,
      indicators: [],
      isFullscreen: false,
    }));
    setCharts(prev => [...prev, ...newCharts]);
  }, []);

  return (
    <Box sx={{ p: 3 }}>
      <Paper sx={{ p: 2, mb: 3 }}>
        <Typography variant="h4" gutterBottom>
          Drag-to-Resize Chart Test
        </Typography>
        <Typography variant="body1" sx={{ mb: 2 }}>
          Test the new resize handle feature:
        </Typography>
        <Box sx={{ display: 'flex', gap: 2, mb: 2 }}>
          <Button variant="contained" onClick={handleAddChart}>
            Add Single Chart
          </Button>
          <Button variant="outlined" onClick={addMultipleCharts}>
            Add 4 Charts
          </Button>
          <Button 
            variant="outlined" 
            color="error" 
            onClick={() => setCharts([])}
            disabled={charts.length === 0}
          >
            Clear All
          </Button>
        </Box>
        <Typography variant="body2" color="text.secondary">
          • Look for the resize handle in the bottom-right corner of each chart
          • Drag the handle up/down to resize the chart height
          • The handle should be visually obvious but not intrusive
          • Height changes should be saved to the chart configuration
          • Resize should work with different column layouts
        </Typography>
      </Paper>

      <ChartGrid
        columns={columns}
        charts={charts}
        onAddChart={handleAddChart}
        onRemoveChart={handleRemoveChart}
        onUpdateChart={handleUpdateChart}
        onColumnsChange={handleColumnsChange}
      />

      {/* Debug Info */}
      {charts.length > 0 && (
        <Paper sx={{ p: 2, mt: 3, backgroundColor: 'grey.50' }}>
          <Typography variant="h6" gutterBottom>
            Debug Info
          </Typography>
          {charts.map(chart => (
            <Typography key={chart.id} variant="body2" sx={{ fontFamily: 'monospace' }}>
              {chart.symbol}: {chart.customHeight ? `${chart.customHeight}px (custom)` : 'default height'}
            </Typography>
          ))}
        </Paper>
      )}
    </Box>
  );
};

export default ResizeDragTest;
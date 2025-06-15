import React, { useCallback } from 'react';
import {
  Box,
  Grid,
  Button,
  Paper,
  Typography,
  Slider,
  useTheme,
  useMediaQuery,
} from '@mui/material';
import {
  Add as AddIcon,
  GridView as GridViewIcon,
} from '@mui/icons-material';
import { ChartGridProps } from '../../types/chart';
import ChartGridItem from './ChartGridItem.tsx';

const ChartGrid: React.FC<ChartGridProps> = ({
  columns,
  charts,
  onAddChart,
  onRemoveChart,
  onUpdateChart,
  onColumnsChange,
}) => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const isTablet = useMediaQuery(theme.breakpoints.down('lg'));

  // Responsive column constraints
  const maxColumns = isMobile ? 1 : isTablet ? 2 : 4;
  const actualColumns = Math.min(columns, maxColumns);

  const handleAddChart = useCallback(() => {
    onAddChart();
  }, [onAddChart]);

  const handleColumnsChange = useCallback((_: Event, newValue: number | number[]) => {
    const newColumns = Array.isArray(newValue) ? newValue[0] : newValue;
    onColumnsChange(Math.min(newColumns, maxColumns));
  }, [onColumnsChange, maxColumns]);

  // Calculate grid spacing - simpler approach
  const gridSpacing = actualColumns === 1 ? 3 : actualColumns === 2 ? 2 : 1;
  
  // Use consistent height for all charts - let them size naturally with min-height
  const baseChartHeight = actualColumns === 1 ? 600 : actualColumns === 2 ? 500 : 450;

  // Helper function to get effective height for a chart
  const getChartHeight = useCallback((chart: { customHeight?: number }) => {
    return chart.customHeight || baseChartHeight;
  }, [baseChartHeight]);

  // Determine where to place the "Add Chart" button
  const shouldCenterAddButton = charts.length === 0;
  const shouldShowInGrid = charts.length > 0;

  return (
    <Box sx={{ p: 2, width: '100%', height: '100%' }}>
      {/* Column Control */}
      <Paper sx={{ p: 2, mb: 2, display: 'flex', alignItems: 'center', gap: 2 }}>
        <GridViewIcon color="primary" />
        <Typography variant="body2" sx={{ minWidth: 60 }}>
          Columns:
        </Typography>
        <Box sx={{ width: 200 }}>
          <Slider
            value={actualColumns}
            onChange={handleColumnsChange}
            min={1}
            max={maxColumns}
            step={1}
            marks
            valueLabelDisplay="auto"
            size="small"
          />
        </Box>
        <Typography variant="body2" color="text.secondary">
          ({charts.length} chart{charts.length !== 1 ? 's' : ''})
        </Typography>
      </Paper>

      {/* Empty State - Centered Add Button */}
      {shouldCenterAddButton && (
        <Box
          sx={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            height: 400,
            textAlign: 'center',
          }}
        >
          <Typography variant="h5" color="text.secondary" gutterBottom>
            Start Building Your Trading Dashboard
          </Typography>
          <Typography variant="body1" color="text.secondary" sx={{ mb: 3 }}>
            Add your first chart to begin analyzing markets
          </Typography>
          <Button
            variant="contained"
            size="large"
            startIcon={<AddIcon />}
            onClick={handleAddChart}
            sx={{
              px: 4,
              py: 1.5,
              fontSize: '1.1rem',
            }}
          >
            Add Chart
          </Button>
        </Box>
      )}

      {/* Chart Grid */}
      {shouldShowInGrid && (
        <Grid container spacing={gridSpacing}>
          {charts.map((chart) => (
            <Grid
              key={chart.id}
              item
              xs={12}
              md={actualColumns === 1 ? 12 : 12 / actualColumns}
              lg={12 / actualColumns}
            >
              <ChartGridItem
                chart={chart}
                height={getChartHeight(chart)}
                baseHeight={baseChartHeight}
                columns={actualColumns}
                totalCharts={charts.length}
                onRemove={() => onRemoveChart(chart.id)}
                onUpdate={(updates) => onUpdateChart(chart.id, updates)}
              />
            </Grid>
          ))}

          {/* Add Chart Button in Grid */}
          <Grid
            item
            xs={12}
            md={actualColumns === 1 ? 12 : 12 / actualColumns}
            lg={12 / actualColumns}
          >
            <Paper
              sx={{
                height: baseChartHeight,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                border: `2px dashed ${theme.palette.divider}`,
                backgroundColor: 'transparent',
                cursor: 'pointer',
                transition: 'all 0.2s ease-in-out',
                '&:hover': {
                  borderColor: theme.palette.primary.main,
                  backgroundColor: theme.palette.action.hover,
                },
              }}
              onClick={handleAddChart}
            >
              <AddIcon
                sx={{
                  fontSize: 48,
                  color: theme.palette.text.secondary,
                  mb: 1,
                }}
              />
              <Typography variant="h6" color="text.secondary">
                Add Chart
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Click to add a new chart
              </Typography>
            </Paper>
          </Grid>
        </Grid>
      )}
    </Box>
  );
};

export default ChartGrid;
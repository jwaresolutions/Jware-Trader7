import React, { useState } from 'react';
import {
  Box,
  Paper,
  Typography,
  Button,
  Chip,
  Alert,
  Grid,
} from '@mui/material';
import { IndicatorConfig } from '../../types/chart';
import { 
  calculateChartHeights, 
  getIndicatorDisplayInfo,
  countSubChartIndicators 
} from '../../utils/chartHeightCalculator.ts';

/**
 * Demo component to showcase dynamic height calculation
 * This demonstrates how chart heights adjust based on sub-chart indicators
 */
const DynamicHeightDemo: React.FC = () => {
  const [indicators, setIndicators] = useState<IndicatorConfig[]>([]);

  // Sample indicators for demonstration
  const sampleIndicators: IndicatorConfig[] = [
    {
      id: 'sma_20',
      type: 'SMA',
      parameters: { period: 20 },
      subChart: false,
      visualization: { color: '#ff9800', lineWidth: 1 },
      enabled: true
    },
    {
      id: 'rsi_14',
      type: 'RSI',
      parameters: { period: 14 },
      subChart: true,
      visualization: { color: '#9c27b0', lineWidth: 1 },
      enabled: true
    },
    {
      id: 'macd_12_26_9',
      type: 'MACD',
      parameters: { fastPeriod: 12, slowPeriod: 26, signalPeriod: 9 },
      subChart: true,
      visualization: { color: '#2196f3', lineWidth: 1 },
      enabled: true
    },
    {
      id: 'volume',
      type: 'VOLUME',
      parameters: {},
      subChart: true,
      visualization: { color: '#4caf50', lineWidth: 1 },
      enabled: true
    }
  ];

  const addIndicator = (indicator: IndicatorConfig) => {
    setIndicators(prev => [...prev, indicator]);
  };

  const removeIndicator = (id: string) => {
    setIndicators(prev => prev.filter(ind => ind.id !== id));
  };

  const clearAll = () => {
    setIndicators([]);
  };

  // Calculate heights for different column layouts
  const heights1Col = calculateChartHeights(indicators, 1);
  const heights2Col = calculateChartHeights(indicators, 2);
  const heights3Col = calculateChartHeights(indicators, 3);

  const indicatorInfo = getIndicatorDisplayInfo(indicators);
  const subChartCount = countSubChartIndicators(indicators);

  return (
    <Box sx={{ p: 3 }}>
      <Typography variant="h4" gutterBottom>
        Dynamic Chart Height Calculator Demo
      </Typography>
      
      <Alert severity="info" sx={{ mb: 3 }}>
        This demo shows how chart container heights automatically adjust based on the number of sub-chart indicators (RSI, MACD, Volume, etc.).
      </Alert>

      <Grid container spacing={3}>
        {/* Controls */}
        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 2 }}>
            <Typography variant="h6" gutterBottom>
              Add Indicators
            </Typography>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              {sampleIndicators.map(indicator => {
                const isAdded = indicators.some(ind => ind.id === indicator.id);
                return (
                  <Button
                    key={indicator.id}
                    variant={isAdded ? "outlined" : "contained"}
                    color={isAdded ? "secondary" : "primary"}
                    onClick={() => isAdded ? removeIndicator(indicator.id) : addIndicator(indicator)}
                    disabled={false}
                    sx={{ justifyContent: 'flex-start' }}
                  >
                    {indicator.type} ({indicator.subChart ? 'Sub-chart' : 'Main chart'})
                    {isAdded && ' ✓'}
                  </Button>
                );
              })}
              <Button variant="outlined" color="error" onClick={clearAll} sx={{ mt: 1 }}>
                Clear All
              </Button>
            </Box>
          </Paper>
        </Grid>

        {/* Current Indicators */}
        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 2 }}>
            <Typography variant="h6" gutterBottom>
              Current Indicators ({indicators.length})
            </Typography>
            {indicators.length === 0 ? (
              <Typography color="text.secondary">No indicators added</Typography>
            ) : (
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                {indicators.map(indicator => (
                  <Chip
                    key={indicator.id}
                    label={`${indicator.type}${indicator.subChart ? ' (Sub)' : ''}`}
                    color={indicator.subChart ? "primary" : "default"}
                    onDelete={() => removeIndicator(indicator.id)}
                  />
                ))}
              </Box>
            )}
            
            <Box sx={{ mt: 2 }}>
              <Typography variant="body2" color="text.secondary">
                Main chart indicators: {indicatorInfo.mainChart}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Sub-chart indicators: {indicatorInfo.subChart}
              </Typography>
            </Box>
          </Paper>
        </Grid>

        {/* Height Calculations */}
        <Grid item xs={12}>
          <Paper sx={{ p: 2 }}>
            <Typography variant="h6" gutterBottom>
              Dynamic Height Calculations
            </Typography>
            
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              Heights automatically adjust based on sub-chart indicators. Each sub-chart needs its own space.
            </Typography>

            <Grid container spacing={2}>
              <Grid item xs={12} md={4}>
                <Box sx={{ 
                  border: 1, 
                  borderColor: 'divider', 
                  borderRadius: 1, 
                  p: 2,
                  height: `${Math.min(heights1Col.containerHeight, 400)}px`,
                  bgcolor: 'background.default'
                }}>
                  <Typography variant="subtitle1" gutterBottom>
                    1 Column Layout
                  </Typography>
                  <Typography variant="body2">Container: {heights1Col.containerHeight}px</Typography>
                  <Typography variant="body2">Main Chart: {heights1Col.mainChartHeight}px</Typography>
                  <Typography variant="body2">Sub-charts: {heights1Col.totalSubChartsHeight}px</Typography>
                  <Typography variant="body2">Available: {heights1Col.availableChartHeight}px</Typography>
                  
                  {/* Visual representation */}
                  <Box sx={{ mt: 1, position: 'relative' }}>
                    <Box sx={{ 
                      height: Math.max(heights1Col.mainChartHeight / 4, 40), 
                      bgcolor: 'primary.light', 
                      mb: 0.5,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}>
                      <Typography variant="caption">Main Chart</Typography>
                    </Box>
                    {Array.from({ length: subChartCount }, (_, i) => (
                      <Box key={i} sx={{ 
                        height: Math.max(heights1Col.subChartHeight / 4, 20), 
                        bgcolor: 'secondary.light', 
                        mb: 0.5,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                      }}>
                        <Typography variant="caption">Sub-chart {i + 1}</Typography>
                      </Box>
                    ))}
                  </Box>
                </Box>
              </Grid>

              <Grid item xs={12} md={4}>
                <Box sx={{ 
                  border: 1, 
                  borderColor: 'divider', 
                  borderRadius: 1, 
                  p: 2,
                  height: `${Math.min(heights2Col.containerHeight, 400)}px`,
                  bgcolor: 'background.default'
                }}>
                  <Typography variant="subtitle1" gutterBottom>
                    2 Column Layout
                  </Typography>
                  <Typography variant="body2">Container: {heights2Col.containerHeight}px</Typography>
                  <Typography variant="body2">Main Chart: {heights2Col.mainChartHeight}px</Typography>
                  <Typography variant="body2">Sub-charts: {heights2Col.totalSubChartsHeight}px</Typography>
                  <Typography variant="body2">Available: {heights2Col.availableChartHeight}px</Typography>
                  
                  {/* Visual representation */}
                  <Box sx={{ mt: 1 }}>
                    <Box sx={{ 
                      height: Math.max(heights2Col.mainChartHeight / 4, 30), 
                      bgcolor: 'primary.light', 
                      mb: 0.5,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}>
                      <Typography variant="caption">Main Chart</Typography>
                    </Box>
                    {Array.from({ length: subChartCount }, (_, i) => (
                      <Box key={i} sx={{ 
                        height: Math.max(heights2Col.subChartHeight / 4, 15), 
                        bgcolor: 'secondary.light', 
                        mb: 0.5,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                      }}>
                        <Typography variant="caption">Sub {i + 1}</Typography>
                      </Box>
                    ))}
                  </Box>
                </Box>
              </Grid>

              <Grid item xs={12} md={4}>
                <Box sx={{ 
                  border: 1, 
                  borderColor: 'divider', 
                  borderRadius: 1, 
                  p: 2,
                  height: `${Math.min(heights3Col.containerHeight, 400)}px`,
                  bgcolor: 'background.default'
                }}>
                  <Typography variant="subtitle1" gutterBottom>
                    3 Column Layout
                  </Typography>
                  <Typography variant="body2">Container: {heights3Col.containerHeight}px</Typography>
                  <Typography variant="body2">Main Chart: {heights3Col.mainChartHeight}px</Typography>
                  <Typography variant="body2">Sub-charts: {heights3Col.totalSubChartsHeight}px</Typography>
                  <Typography variant="body2">Available: {heights3Col.availableChartHeight}px</Typography>
                  
                  {/* Visual representation */}
                  <Box sx={{ mt: 1 }}>
                    <Box sx={{ 
                      height: Math.max(heights3Col.mainChartHeight / 4, 25), 
                      bgcolor: 'primary.light', 
                      mb: 0.5,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}>
                      <Typography variant="caption">Main</Typography>
                    </Box>
                    {Array.from({ length: subChartCount }, (_, i) => (
                      <Box key={i} sx={{ 
                        height: Math.max(heights3Col.subChartHeight / 4, 12), 
                        bgcolor: 'secondary.light', 
                        mb: 0.5,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                      }}>
                        <Typography variant="caption">S{i + 1}</Typography>
                      </Box>
                    ))}
                  </Box>
                </Box>
              </Grid>
            </Grid>
          </Paper>
        </Grid>
      </Grid>
    </Box>
  );
};

export default DynamicHeightDemo;
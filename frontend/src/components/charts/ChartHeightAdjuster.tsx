import React, { useState, useCallback } from 'react';
import {
  Box,
  Typography,
  Slider,
  TextField,
  InputAdornment,
  ButtonGroup,
  Button,
  Chip,
  FormControl,
  FormLabel,
  Stack,
} from '@mui/material';
import {
  Height as HeightIcon,
  AspectRatio as AspectRatioIcon,
} from '@mui/icons-material';

interface ChartHeightAdjusterProps {
  currentHeight?: number;
  baseHeight: number; // The default height for the current column layout
  columns: number;
  onChange: (height: number | undefined) => void;
}

// Height presets based on common use cases
const HEIGHT_PRESETS = {
  small: { label: 'Small', multiplier: 0.7 },
  medium: { label: 'Medium', multiplier: 1.0 },
  large: { label: 'Large', multiplier: 1.4 },
  xlarge: { label: 'X-Large', multiplier: 1.8 },
};

const ChartHeightAdjuster: React.FC<ChartHeightAdjusterProps> = ({
  currentHeight,
  baseHeight,
  columns,
  onChange,
}) => {
  const [mode, setMode] = useState<'preset' | 'custom'>('preset');
  const [customValue, setCustomValue] = useState<string>('');

  // Calculate effective height (use custom height if set, otherwise base height)
  const effectiveHeight = currentHeight || baseHeight;
  
  // Determine which preset is currently active (if any)
  const activePreset = Object.entries(HEIGHT_PRESETS).find(([_, preset]) => {
    const presetHeight = Math.round(baseHeight * preset.multiplier);
    return Math.abs(effectiveHeight - presetHeight) < 10; // Allow 10px tolerance
  })?.[0];

  // Calculate min/max for custom slider
  const minHeight = Math.max(200, baseHeight * 0.5);
  const maxHeight = baseHeight * 2.5;

  const handlePresetChange = useCallback((presetKey: string) => {
    const preset = HEIGHT_PRESETS[presetKey as keyof typeof HEIGHT_PRESETS];
    if (preset) {
      const newHeight = Math.round(baseHeight * preset.multiplier);
      onChange(newHeight === baseHeight ? undefined : newHeight);
    }
  }, [baseHeight, onChange]);

  const handleCustomSliderChange = useCallback((_: Event, value: number | number[]) => {
    const newHeight = Array.isArray(value) ? value[0] : value;
    onChange(newHeight === baseHeight ? undefined : newHeight);
  }, [baseHeight, onChange]);

  const handleCustomInputChange = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const value = event.target.value;
    setCustomValue(value);
    
    const numValue = parseInt(value, 10);
    if (!isNaN(numValue) && numValue >= minHeight && numValue <= maxHeight) {
      onChange(numValue === baseHeight ? undefined : numValue);
    }
  }, [minHeight, maxHeight, baseHeight, onChange]);

  const handleCustomInputBlur = useCallback(() => {
    const numValue = parseInt(customValue, 10);
    if (isNaN(numValue) || numValue < minHeight || numValue > maxHeight) {
      setCustomValue(effectiveHeight.toString());
    }
  }, [customValue, minHeight, maxHeight, effectiveHeight]);

  const handleReset = useCallback(() => {
    onChange(undefined);
    setCustomValue('');
  }, [onChange]);

  // Update custom value when effective height changes
  React.useEffect(() => {
    if (mode === 'custom') {
      setCustomValue(effectiveHeight.toString());
    }
  }, [effectiveHeight, mode]);

  return (
    <Box sx={{ p: 2 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
        <HeightIcon color="primary" />
        <Typography variant="h6">Chart Height</Typography>
        {currentHeight && (
          <Chip
            label="Custom"
            size="small"
            color="primary"
            variant="outlined"
          />
        )}
      </Box>

      <Stack spacing={3}>
        {/* Current Info */}
        <Box sx={{ 
          p: 2, 
          backgroundColor: 'background.paper', 
          borderRadius: 1,
          border: 1,
          borderColor: 'divider'
        }}>
          <Typography variant="body2" color="text.secondary" gutterBottom>
            Current: {effectiveHeight}px
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Default for {columns} column{columns !== 1 ? 's' : ''}: {baseHeight}px
          </Typography>
        </Box>

        {/* Mode Selection */}
        <FormControl>
          <FormLabel>Adjustment Mode</FormLabel>
          <ButtonGroup variant="outlined" sx={{ mt: 1 }}>
            <Button
              variant={mode === 'preset' ? 'contained' : 'outlined'}
              onClick={() => setMode('preset')}
            >
              Presets
            </Button>
            <Button
              variant={mode === 'custom' ? 'contained' : 'outlined'}
              onClick={() => setMode('custom')}
            >
              Custom
            </Button>
          </ButtonGroup>
        </FormControl>

        {/* Preset Mode */}
        {mode === 'preset' && (
          <Box>
            <Typography variant="body2" color="text.secondary" gutterBottom>
              Choose a preset size:
            </Typography>
            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
              {Object.entries(HEIGHT_PRESETS).map(([key, preset]) => {
                const presetHeight = Math.round(baseHeight * preset.multiplier);
                const isActive = activePreset === key;
                
                return (
                  <Button
                    key={key}
                    variant={isActive ? 'contained' : 'outlined'}
                    size="small"
                    onClick={() => handlePresetChange(key)}
                    sx={{ minWidth: 80 }}
                  >
                    <Box sx={{ textAlign: 'center' }}>
                      <Typography variant="body2" component="div">
                        {preset.label}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {presetHeight}px
                      </Typography>
                    </Box>
                  </Button>
                );
              })}
            </Stack>
          </Box>
        )}

        {/* Custom Mode */}
        {mode === 'custom' && (
          <Box>
            <Typography variant="body2" color="text.secondary" gutterBottom>
              Adjust height manually:
            </Typography>
            
            <Box sx={{ px: 2, mb: 2 }}>
              <Slider
                value={effectiveHeight}
                onChange={handleCustomSliderChange}
                min={minHeight}
                max={maxHeight}
                step={10}
                marks={[
                  { value: minHeight, label: `${minHeight}px` },
                  { value: baseHeight, label: `Default (${baseHeight}px)` },
                  { value: maxHeight, label: `${maxHeight}px` },
                ]}
                valueLabelDisplay="auto"
                valueLabelFormat={(value) => `${value}px`}
              />
            </Box>

            <TextField
              size="small"
              label="Height"
              value={customValue}
              onChange={handleCustomInputChange}
              onBlur={handleCustomInputBlur}
              onFocus={() => setCustomValue(effectiveHeight.toString())}
              InputProps={{
                endAdornment: <InputAdornment position="end">px</InputAdornment>,
              }}
              error={!!customValue && (isNaN(parseInt(customValue, 10)) || parseInt(customValue, 10) < minHeight || parseInt(customValue, 10) > maxHeight)}
              helperText={`Range: ${minHeight}px - ${maxHeight}px`}
              sx={{ width: 120 }}
            />
          </Box>
        )}

        {/* Reset Button */}
        {currentHeight && (
          <Button
            variant="outlined"
            size="small"
            onClick={handleReset}
            startIcon={<AspectRatioIcon />}
            sx={{ alignSelf: 'flex-start' }}
          >
            Reset to Default
          </Button>
        )}
      </Stack>
    </Box>
  );
};

export default ChartHeightAdjuster;
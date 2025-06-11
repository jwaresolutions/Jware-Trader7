import React from 'react';
import { 
  ToggleButton, 
  ToggleButtonGroup, 
  Box, 
  Typography,
  useTheme
} from '@mui/material';

export interface Timeframe {
  value: string;
  label: string;
  duration: number; // in minutes
}

export const TIMEFRAMES: Timeframe[] = [
  { value: '1m', label: '1m', duration: 1 },
  { value: '5m', label: '5m', duration: 5 },
  { value: '15m', label: '15m', duration: 15 },
  { value: '30m', label: '30m', duration: 30 },
  { value: '1h', label: '1h', duration: 60 },
  { value: '4h', label: '4h', duration: 240 },
  { value: '1d', label: '1D', duration: 1440 },
  { value: '1w', label: '1W', duration: 10080 },
];

interface TimeframeSelectorProps {
  selectedTimeframe: string;
  onTimeframeChange: (timeframe: string) => void;
  availableTimeframes?: string[];
  size?: 'small' | 'medium' | 'large';
  orientation?: 'horizontal' | 'vertical';
}

const TimeframeSelector: React.FC<TimeframeSelectorProps> = ({
  selectedTimeframe,
  onTimeframeChange,
  availableTimeframes,
  size = 'small',
  orientation = 'horizontal'
}) => {
  const theme = useTheme();

  const displayTimeframes = availableTimeframes 
    ? TIMEFRAMES.filter(tf => availableTimeframes.includes(tf.value))
    : TIMEFRAMES;

  const handleTimeframeChange = (
    _event: React.MouseEvent<HTMLElement>,
    newTimeframe: string | null,
  ) => {
    if (newTimeframe !== null) {
      onTimeframeChange(newTimeframe);
    }
  };

  return (
    <Box>
      <Typography 
        variant="caption" 
        color="text.secondary" 
        sx={{ mb: 1, display: 'block' }}
      >
        Timeframe
      </Typography>
      <ToggleButtonGroup
        value={selectedTimeframe}
        exclusive
        onChange={handleTimeframeChange}
        aria-label="chart timeframe"
        size={size}
        orientation={orientation}
        sx={{
          '& .MuiToggleButton-root': {
            border: `1px solid ${theme.palette.divider}`,
            borderRadius: '4px',
            margin: '1px',
            minWidth: orientation === 'horizontal' ? '40px' : '48px',
            height: orientation === 'horizontal' ? '32px' : '36px',
            fontSize: '0.75rem',
            fontWeight: 500,
            color: theme.palette.text.secondary,
            backgroundColor: 'transparent',
            '&:hover': {
              backgroundColor: theme.palette.action.hover,
              borderColor: theme.palette.primary.main,
            },
            '&.Mui-selected': {
              backgroundColor: theme.palette.primary.main,
              color: theme.palette.primary.contrastText,
              borderColor: theme.palette.primary.main,
              '&:hover': {
                backgroundColor: theme.palette.primary.dark,
              },
            },
          },
        }}
      >
        {displayTimeframes.map((timeframe) => (
          <ToggleButton 
            key={timeframe.value} 
            value={timeframe.value}
            aria-label={`${timeframe.label} timeframe`}
          >
            {timeframe.label}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
    </Box>
  );
};

export default TimeframeSelector;
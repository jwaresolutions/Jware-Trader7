import React, { useState, useEffect } from 'react';
import {
  Box,
  Paper,
  Typography,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Switch,
  FormControlLabel,
  Slider,
  TextField,
  Button,
  Grid,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Alert,
  Divider,
  List,
  ListItem,
  ListItemText,
  ListItemSecondaryAction,
  IconButton,
} from '@mui/material';
import {
  Add as AddIcon,
  Delete as DeleteIcon,
  Timeline as TimelineIcon,
  Info as InfoIcon,
} from '@mui/icons-material';
import { useSelector, useDispatch } from 'react-redux';
import { RootState } from '../../store/store';
import {
  closeMultiTimeframeEditor,
  updateMultiTimeframeConfig,
  enableMultiTimeframe,
  disableMultiTimeframe,
  MultiTimeframeConfig,
} from '../../store/slices/strategySlice';

const TIMEFRAMES = [
  { value: '1m', label: '1 Minute' },
  { value: '5m', label: '5 Minutes' },
  { value: '15m', label: '15 Minutes' },
  { value: '30m', label: '30 Minutes' },
  { value: '1h', label: '1 Hour' },
  { value: '4h', label: '4 Hours' },
  { value: '1d', label: '1 Day' },
  { value: '1w', label: '1 Week' },
  { value: '1M', label: '1 Month' },
];

const ALIGNMENT_OPTIONS = [
  { value: 'strict', label: 'Strict', description: 'All timeframes must align for signal' },
  { value: 'loose', label: 'Loose', description: 'Primary + majority of secondary timeframes' },
];

const MultiTimeframeEditor: React.FC = () => {
  const dispatch = useDispatch();
  const state = useSelector((state: RootState) => state.strategy);
  const multiTimeframeEditor = (state as any).multiTimeframeEditor || { isOpen: false };
  const currentStrategy = state.currentStrategy;

  const [isEnabled, setIsEnabled] = useState(false);
  const [primaryTimeframe, setPrimaryTimeframe] = useState('1h');
  const [secondaryTimeframes, setSecondaryTimeframes] = useState<string[]>(['4h', '1d']);
  const [alignment, setAlignment] = useState<'strict' | 'loose'>('loose');
  const [lookback, setLookback] = useState(50);
  const [showInfo, setShowInfo] = useState(false);

  useEffect(() => {
    if (currentStrategy?.multiTimeframe) {
      setIsEnabled(true);
      setPrimaryTimeframe(currentStrategy.multiTimeframe.primary);
      setSecondaryTimeframes(currentStrategy.multiTimeframe.secondary);
      setAlignment(currentStrategy.multiTimeframe.alignment);
      setLookback(currentStrategy.multiTimeframe.lookback);
    } else {
      setIsEnabled(false);
    }
  }, [currentStrategy]);

  const handleClose = () => {
    dispatch(closeMultiTimeframeEditor());
  };

  const handleSave = () => {
    if (isEnabled) {
      const config: Partial<MultiTimeframeConfig> = {
        primary: primaryTimeframe,
        secondary: secondaryTimeframes,
        alignment,
        lookback,
      };
      
      if (!currentStrategy?.multiTimeframe) {
        dispatch(enableMultiTimeframe());
      }
      dispatch(updateMultiTimeframeConfig(config));
    } else {
      dispatch(disableMultiTimeframe());
    }
    handleClose();
  };

  const handleAddSecondaryTimeframe = (timeframe: string) => {
    if (!secondaryTimeframes.includes(timeframe) && timeframe !== primaryTimeframe) {
      setSecondaryTimeframes(prev => [...prev, timeframe]);
    }
  };

  const handleRemoveSecondaryTimeframe = (timeframe: string) => {
    setSecondaryTimeframes(prev => prev.filter(tf => tf !== timeframe));
  };

  const getTimeframeLabel = (value: string) => {
    return TIMEFRAMES.find(tf => tf.value === value)?.label || value;
  };

  const availableSecondaryTimeframes = TIMEFRAMES.filter(
    tf => tf.value !== primaryTimeframe && !secondaryTimeframes.includes(tf.value)
  );

  return (
    <Dialog
      open={multiTimeframeEditor.isOpen}
      onClose={handleClose}
      maxWidth="md"
      fullWidth
    >
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <TimelineIcon />
        <Typography variant="h6">Multi-Timeframe Configuration</Typography>
        <Button
          size="small"
          startIcon={<InfoIcon />}
          onClick={() => setShowInfo(!showInfo)}
        >
          Info
        </Button>
      </DialogTitle>

      <DialogContent>
        {showInfo && (
          <Alert severity="info" sx={{ mb: 2 }}>
            <Typography variant="body2">
              Multi-timeframe analysis helps improve signal quality by confirming trends across different time horizons.
              <br />• <strong>Primary:</strong> Main timeframe for trade execution
              <br />• <strong>Secondary:</strong> Higher timeframes for trend confirmation
              <br />• <strong>Strict:</strong> All timeframes must agree
              <br />• <strong>Loose:</strong> Primary + majority of secondary timeframes must agree
            </Typography>
          </Alert>
        )}

        <FormControlLabel
          control={
            <Switch
              checked={isEnabled}
              onChange={(e) => setIsEnabled(e.target.checked)}
            />
          }
          label="Enable Multi-Timeframe Analysis"
          sx={{ mb: 3 }}
        />

        {isEnabled && (
          <Box>
            <Grid container spacing={3}>
              {/* Primary Timeframe */}
              <Grid item xs={12} md={6}>
                <FormControl fullWidth>
                  <InputLabel>Primary Timeframe</InputLabel>
                  <Select
                    value={primaryTimeframe}
                    onChange={(e) => setPrimaryTimeframe(e.target.value)}
                    label="Primary Timeframe"
                  >
                    {TIMEFRAMES.map((tf) => (
                      <MenuItem key={tf.value} value={tf.value}>
                        {tf.label}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>

              {/* Alignment Strategy */}
              <Grid item xs={12} md={6}>
                <FormControl fullWidth>
                  <InputLabel>Alignment Strategy</InputLabel>
                  <Select
                    value={alignment}
                    onChange={(e) => setAlignment(e.target.value as 'strict' | 'loose')}
                    label="Alignment Strategy"
                  >
                    {ALIGNMENT_OPTIONS.map((option) => (
                      <MenuItem key={option.value} value={option.value}>
                        {option.label}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>

              {/* Lookback Period */}
              <Grid item xs={12}>
                <Typography gutterBottom>
                  Lookback Period: {lookback} periods
                </Typography>
                <Slider
                  value={lookback}
                  onChange={(_, value) => setLookback(value as number)}
                  min={10}
                  max={200}
                  step={5}
                  marks={[
                    { value: 10, label: '10' },
                    { value: 50, label: '50' },
                    { value: 100, label: '100' },
                    { value: 200, label: '200' },
                  ]}
                />
                <Typography variant="caption" color="textSecondary">
                  Number of periods to analyze for trend confirmation
                </Typography>
              </Grid>
            </Grid>

            <Divider sx={{ my: 3 }} />

            {/* Secondary Timeframes */}
            <Typography variant="h6" gutterBottom>
              Secondary Timeframes
            </Typography>
            <Typography variant="body2" color="textSecondary" sx={{ mb: 2 }}>
              Higher timeframes used for trend confirmation
            </Typography>

            {/* Current Secondary Timeframes */}
            <List>
              {secondaryTimeframes.map((timeframe) => (
                <ListItem key={timeframe} divider>
                  <ListItemText
                    primary={getTimeframeLabel(timeframe)}
                    secondary={`${timeframe} timeframe`}
                  />
                  <ListItemSecondaryAction>
                    <IconButton
                      edge="end"
                      onClick={() => handleRemoveSecondaryTimeframe(timeframe)}
                    >
                      <DeleteIcon />
                    </IconButton>
                  </ListItemSecondaryAction>
                </ListItem>
              ))}
            </List>

            {/* Add Secondary Timeframe */}
            {availableSecondaryTimeframes.length > 0 && (
              <Box sx={{ mt: 2 }}>
                <Typography variant="subtitle2" gutterBottom>
                  Add Secondary Timeframe:
                </Typography>
                <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                  {availableSecondaryTimeframes.map((tf) => (
                    <Chip
                      key={tf.value}
                      label={tf.label}
                      onClick={() => handleAddSecondaryTimeframe(tf.value)}
                      variant="outlined"
                      clickable
                      icon={<AddIcon />}
                    />
                  ))}
                </Box>
              </Box>
            )}

            {/* Configuration Summary */}
            <Paper sx={{ p: 2, mt: 3, bgcolor: 'background.default' }}>
              <Typography variant="subtitle2" gutterBottom>
                Configuration Summary:
              </Typography>
              <Typography variant="body2">
                • Primary: <strong>{getTimeframeLabel(primaryTimeframe)}</strong>
              </Typography>
              <Typography variant="body2">
                • Secondary: <strong>{secondaryTimeframes.map(tf => getTimeframeLabel(tf)).join(', ')}</strong>
              </Typography>
              <Typography variant="body2">
                • Strategy: <strong>{ALIGNMENT_OPTIONS.find(opt => opt.value === alignment)?.description}</strong>
              </Typography>
              <Typography variant="body2">
                • Lookback: <strong>{lookback} periods</strong>
              </Typography>
            </Paper>
          </Box>
        )}
      </DialogContent>

      <DialogActions>
        <Button onClick={handleClose}>
          Cancel
        </Button>
        <Button
          variant="contained"
          onClick={handleSave}
        >
          Save Configuration
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default MultiTimeframeEditor;
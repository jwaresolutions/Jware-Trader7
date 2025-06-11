import React from 'react';
import {
  Box,
  Grid,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Chip,
  Typography,
  Paper,
  Autocomplete,
} from '@mui/material';
import { useSelector, useDispatch } from 'react-redux';
import { RootState } from '../../store/store';
import { strategyActions } from '../../store/store';

const TIMEFRAMES = [
  { value: '1m', label: '1 Minute' },
  { value: '5m', label: '5 Minutes' },
  { value: '15m', label: '15 Minutes' },
  { value: '30m', label: '30 Minutes' },
  { value: '1h', label: '1 Hour' },
  { value: '4h', label: '4 Hours' },
  { value: '1d', label: '1 Day' },
];

const POPULAR_SYMBOLS = [
  'AAPL', 'GOOGL', 'MSFT', 'AMZN', 'TSLA', 'META', 'NVDA', 'AMD',
  'SPY', 'QQQ', 'IWM', 'DIA', 'GLD', 'SLV', 'USO', 'TLT'
];

const StrategyBasics: React.FC = () => {
  const dispatch = useDispatch();
  const { currentStrategy } = useSelector((state: RootState) => state.strategy);

  if (!currentStrategy) {
    return null;
  }

  const handleBasicsUpdate = (updates: any) => {
    dispatch(strategyActions.updateStrategyBasics(updates));
  };

  const handleSymbolsChange = (event: any, newValue: string[]) => {
    handleBasicsUpdate({ symbols: newValue });
  };

  return (
    <Box>
      <Typography variant="h6" gutterBottom>
        Strategy Configuration
      </Typography>
      
      <Grid container spacing={3}>
        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 3 }}>
            <Typography variant="subtitle1" gutterBottom>
              Basic Information
            </Typography>
            
            <TextField
              fullWidth
              label="Strategy Name"
              value={currentStrategy.name}
              onChange={(e) => handleBasicsUpdate({ name: e.target.value })}
              margin="normal"
            />
            
            <TextField
              fullWidth
              label="Description"
              value={currentStrategy.description}
              onChange={(e) => handleBasicsUpdate({ description: e.target.value })}
              multiline
              rows={3}
              margin="normal"
            />
            
            <FormControl fullWidth margin="normal">
              <InputLabel>Timeframe</InputLabel>
              <Select
                value={currentStrategy.timeframe}
                onChange={(e) => handleBasicsUpdate({ timeframe: e.target.value })}
                label="Timeframe"
              >
                {TIMEFRAMES.map((tf) => (
                  <MenuItem key={tf.value} value={tf.value}>
                    {tf.label}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Paper>
        </Grid>
        
        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 3 }}>
            <Typography variant="subtitle1" gutterBottom>
              Trading Symbols
            </Typography>
            
            <Autocomplete
              multiple
              options={POPULAR_SYMBOLS}
              value={currentStrategy.symbols}
              onChange={handleSymbolsChange}
              freeSolo
              renderTags={(value: readonly string[], getTagProps) =>
                value.map((option: string, index: number) => (
                  <Chip variant="outlined" label={option} {...getTagProps({ index })} />
                ))
              }
              renderInput={(params) => (
                <TextField
                  {...params}
                  variant="outlined"
                  label="Select or type symbols"
                  placeholder="Enter symbol..."
                  helperText="Add symbols like AAPL, GOOGL, etc."
                />
              )}
              sx={{ mt: 1 }}
            />
            
            <Box sx={{ mt: 2 }}>
              <Typography variant="body2" color="textSecondary" gutterBottom>
                Popular Symbols:
              </Typography>
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                {POPULAR_SYMBOLS.slice(0, 8).map((symbol) => (
                  <Chip
                    key={symbol}
                    label={symbol}
                    size="small"
                    variant="outlined"
                    onClick={() => {
                      if (!currentStrategy.symbols.includes(symbol)) {
                        handleBasicsUpdate({ 
                          symbols: [...currentStrategy.symbols, symbol] 
                        });
                      }
                    }}
                    sx={{ cursor: 'pointer' }}
                  />
                ))}
              </Box>
            </Box>
          </Paper>
        </Grid>
        
        <Grid item xs={12}>
          <Paper sx={{ p: 3 }}>
            <Typography variant="subtitle1" gutterBottom>
              Strategy Summary
            </Typography>
            
            <Grid container spacing={2}>
              <Grid item xs={6} sm={3}>
                <Box>
                  <Typography variant="body2" color="textSecondary">
                    Timeframe
                  </Typography>
                  <Typography variant="body1">
                    {TIMEFRAMES.find(tf => tf.value === currentStrategy.timeframe)?.label || currentStrategy.timeframe}
                  </Typography>
                </Box>
              </Grid>
              
              <Grid item xs={6} sm={3}>
                <Box>
                  <Typography variant="body2" color="textSecondary">
                    Symbols
                  </Typography>
                  <Typography variant="body1">
                    {currentStrategy.symbols.length} selected
                  </Typography>
                </Box>
              </Grid>
              
              <Grid item xs={6} sm={3}>
                <Box>
                  <Typography variant="body2" color="textSecondary">
                    Buy Conditions
                  </Typography>
                  <Typography variant="body1">
                    {currentStrategy.buyConditions.length} configured
                  </Typography>
                </Box>
              </Grid>
              
              <Grid item xs={6} sm={3}>
                <Box>
                  <Typography variant="body2" color="textSecondary">
                    Sell Conditions
                  </Typography>
                  <Typography variant="body1">
                    {currentStrategy.sellConditions.length} configured
                  </Typography>
                </Box>
              </Grid>
            </Grid>
            
            <Box sx={{ mt: 2 }}>
              <Typography variant="body2" color="textSecondary">
                Status
              </Typography>
              <Chip
                label={currentStrategy.isActive ? "Active" : "Inactive"}
                color={currentStrategy.isActive ? "success" : "default"}
                size="small"
              />
            </Box>
          </Paper>
        </Grid>
      </Grid>
    </Box>
  );
};

export default StrategyBasics;
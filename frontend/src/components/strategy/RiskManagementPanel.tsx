import React from 'react';
import {
  Box,
  Grid,
  Paper,
  Typography,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  InputAdornment,
  Alert,
  Divider,
} from '@mui/material';
import {
  Security as SecurityIcon,
  TrendingUp as ProfitIcon,
  AccountBalance as PositionIcon,
  Warning as WarningIcon,
} from '@mui/icons-material';
import { useSelector, useDispatch } from 'react-redux';
import { RootState } from '../../store/store';
import { strategyActions } from '../../store/store';

const RiskManagementPanel: React.FC = () => {
  const dispatch = useDispatch();
  const { currentStrategy } = useSelector((state: RootState) => state.strategy);

  if (!currentStrategy) {
    return null;
  }

  const { riskManagement } = currentStrategy;

  const handleRiskUpdate = (updates: any) => {
    dispatch(strategyActions.updateRiskManagement(updates));
  };

  const calculateRiskReward = () => {
    if (riskManagement.stopLossValue && riskManagement.takeProfitValue) {
      if (riskManagement.takeProfitType === 'ratio') {
        return riskManagement.takeProfitValue;
      } else if (riskManagement.takeProfitType === 'percentage' && riskManagement.stopLossType === 'percentage') {
        return riskManagement.takeProfitValue / riskManagement.stopLossValue;
      }
    }
    return 0;
  };

  const getPositionSizePercentage = () => {
    if (riskManagement.positionSizeType === 'percentage') {
      return riskManagement.positionSizeValue;
    }
    return 0; // Would calculate based on fixed amount
  };

  return (
    <Box>
      <Box sx={{ display: 'flex', alignItems: 'center', mb: 3 }}>
        <SecurityIcon color="primary" sx={{ mr: 1 }} />
        <Typography variant="h6">Risk Management</Typography>
      </Box>

      <Grid container spacing={3}>
        {/* Stop Loss Configuration */}
        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 3 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
              <WarningIcon color="error" sx={{ mr: 1 }} />
              <Typography variant="subtitle1">Stop Loss</Typography>
            </Box>

            <FormControl fullWidth margin="normal">
              <InputLabel>Stop Loss Type</InputLabel>
              <Select
                value={riskManagement.stopLossType}
                onChange={(e) => handleRiskUpdate({ stopLossType: e.target.value })}
                label="Stop Loss Type"
              >
                <MenuItem value="percentage">Percentage</MenuItem>
                <MenuItem value="fixed">Fixed Amount</MenuItem>
                <MenuItem value="atr">ATR Multiple</MenuItem>
              </Select>
            </FormControl>

            <TextField
              fullWidth
              label={
                riskManagement.stopLossType === 'percentage' 
                  ? 'Stop Loss Percentage'
                  : riskManagement.stopLossType === 'fixed'
                  ? 'Stop Loss Amount'
                  : 'ATR Multiple'
              }
              type="number"
              value={riskManagement.stopLossValue}
              onChange={(e) => handleRiskUpdate({ stopLossValue: parseFloat(e.target.value) || 0 })}
              InputProps={{
                endAdornment: (
                  <InputAdornment position="end">
                    {riskManagement.stopLossType === 'percentage' ? '%' : 
                     riskManagement.stopLossType === 'fixed' ? '$' : 'x'}
                  </InputAdornment>
                ),
              }}
              margin="normal"
              helperText={
                riskManagement.stopLossType === 'percentage'
                  ? 'Percentage below entry price'
                  : riskManagement.stopLossType === 'fixed'
                  ? 'Fixed dollar amount below entry'
                  : 'Multiple of Average True Range'
              }
            />
          </Paper>
        </Grid>

        {/* Take Profit Configuration */}
        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 3 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
              <ProfitIcon color="success" sx={{ mr: 1 }} />
              <Typography variant="subtitle1">Take Profit</Typography>
            </Box>

            <FormControl fullWidth margin="normal">
              <InputLabel>Take Profit Type</InputLabel>
              <Select
                value={riskManagement.takeProfitType}
                onChange={(e) => handleRiskUpdate({ takeProfitType: e.target.value })}
                label="Take Profit Type"
              >
                <MenuItem value="percentage">Percentage</MenuItem>
                <MenuItem value="fixed">Fixed Amount</MenuItem>
                <MenuItem value="ratio">Risk/Reward Ratio</MenuItem>
              </Select>
            </FormControl>

            <TextField
              fullWidth
              label={
                riskManagement.takeProfitType === 'percentage' 
                  ? 'Take Profit Percentage'
                  : riskManagement.takeProfitType === 'fixed'
                  ? 'Take Profit Amount'
                  : 'Risk/Reward Ratio'
              }
              type="number"
              value={riskManagement.takeProfitValue}
              onChange={(e) => handleRiskUpdate({ takeProfitValue: parseFloat(e.target.value) || 0 })}
              InputProps={{
                endAdornment: (
                  <InputAdornment position="end">
                    {riskManagement.takeProfitType === 'percentage' ? '%' : 
                     riskManagement.takeProfitType === 'fixed' ? '$' : ':1'}
                  </InputAdornment>
                ),
              }}
              margin="normal"
              helperText={
                riskManagement.takeProfitType === 'percentage'
                  ? 'Percentage above entry price'
                  : riskManagement.takeProfitType === 'fixed'
                  ? 'Fixed dollar amount above entry'
                  : 'Reward multiple of risk amount'
              }
            />
          </Paper>
        </Grid>

        {/* Position Sizing */}
        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 3 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
              <PositionIcon color="primary" sx={{ mr: 1 }} />
              <Typography variant="subtitle1">Position Sizing</Typography>
            </Box>

            <FormControl fullWidth margin="normal">
              <InputLabel>Position Size Type</InputLabel>
              <Select
                value={riskManagement.positionSizeType}
                onChange={(e) => handleRiskUpdate({ positionSizeType: e.target.value })}
                label="Position Size Type"
              >
                <MenuItem value="percentage">Percentage of Portfolio</MenuItem>
                <MenuItem value="fixed">Fixed Dollar Amount</MenuItem>
                <MenuItem value="kelly">Kelly Criterion</MenuItem>
              </Select>
            </FormControl>

            <TextField
              fullWidth
              label={
                riskManagement.positionSizeType === 'percentage' 
                  ? 'Portfolio Percentage'
                  : riskManagement.positionSizeType === 'fixed'
                  ? 'Fixed Amount'
                  : 'Kelly Multiplier'
              }
              type="number"
              value={riskManagement.positionSizeValue}
              onChange={(e) => handleRiskUpdate({ positionSizeValue: parseFloat(e.target.value) || 0 })}
              InputProps={{
                endAdornment: (
                  <InputAdornment position="end">
                    {riskManagement.positionSizeType === 'percentage' ? '%' : 
                     riskManagement.positionSizeType === 'fixed' ? '$' : 'x'}
                  </InputAdornment>
                ),
              }}
              margin="normal"
              helperText={
                riskManagement.positionSizeType === 'percentage'
                  ? 'Percentage of total portfolio value'
                  : riskManagement.positionSizeType === 'fixed'
                  ? 'Fixed dollar amount per position'
                  : 'Kelly criterion multiplier (0.25 = 25% Kelly)'
              }
            />

            <TextField
              fullWidth
              label="Maximum Positions"
              type="number"
              value={riskManagement.maxPositions}
              onChange={(e) => handleRiskUpdate({ maxPositions: parseInt(e.target.value) || 1 })}
              margin="normal"
              helperText="Maximum number of concurrent positions"
            />
          </Paper>
        </Grid>

        {/* Risk Summary */}
        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 3 }}>
            <Typography variant="subtitle1" gutterBottom>
              Risk Summary
            </Typography>

            <Grid container spacing={2}>
              <Grid item xs={6}>
                <Box>
                  <Typography variant="body2" color="textSecondary">
                    Risk/Reward Ratio
                  </Typography>
                  <Typography variant="h6" color="primary">
                    1:{calculateRiskReward().toFixed(2)}
                  </Typography>
                </Box>
              </Grid>

              <Grid item xs={6}>
                <Box>
                  <Typography variant="body2" color="textSecondary">
                    Position Size
                  </Typography>
                  <Typography variant="h6" color="primary">
                    {riskManagement.positionSizeType === 'percentage' 
                      ? `${riskManagement.positionSizeValue}%`
                      : riskManagement.positionSizeType === 'fixed'
                      ? `$${riskManagement.positionSizeValue}`
                      : `${riskManagement.positionSizeValue}x Kelly`
                    }
                  </Typography>
                </Box>
              </Grid>

              <Grid item xs={6}>
                <Box>
                  <Typography variant="body2" color="textSecondary">
                    Max Positions
                  </Typography>
                  <Typography variant="h6" color="primary">
                    {riskManagement.maxPositions}
                  </Typography>
                </Box>
              </Grid>

              <Grid item xs={6}>
                <Box>
                  <Typography variant="body2" color="textSecondary">
                    Portfolio Risk
                  </Typography>
                  <Typography variant="h6" color="primary">
                    {getPositionSizePercentage() * riskManagement.maxPositions}%
                  </Typography>
                </Box>
              </Grid>
            </Grid>

            <Divider sx={{ my: 2 }} />

            <Box>
              <Typography variant="body2" color="textSecondary" gutterBottom>
                Risk Assessment
              </Typography>
              {calculateRiskReward() >= 2 ? (
                <Alert severity="success">
                  Good risk/reward ratio. Potential for profitable strategy.
                </Alert>
              ) : calculateRiskReward() >= 1.5 ? (
                <Alert severity="warning">
                  Moderate risk/reward ratio. Consider increasing take profit or decreasing stop loss.
                </Alert>
              ) : (
                <Alert severity="error">
                  Poor risk/reward ratio. Strategy may not be profitable long-term.
                </Alert>
              )}
            </Box>
          </Paper>
        </Grid>
      </Grid>
    </Box>
  );
};

export default RiskManagementPanel;
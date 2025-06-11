import React, { useState } from 'react';
import {
  Box,
  Paper,
  Typography,
  Button,
  Grid,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  TextField,
  IconButton,
  Card,
  CardContent,
  Chip,
  Divider,
  Alert,
} from '@mui/material';
import {
  Add as AddIcon,
  Delete as DeleteIcon,
  DragIndicator as DragIcon,
  TrendingUp as TrendingUpIcon,
  TrendingDown as TrendingDownIcon,
} from '@mui/icons-material';
import { useSelector, useDispatch } from 'react-redux';
import { RootState } from '../../store/store';
import { strategyActions } from '../../store/store';

interface ConditionBuilderProps {
  conditionType: 'buy' | 'sell';
}

const ConditionBuilder: React.FC<ConditionBuilderProps> = ({ conditionType }) => {
  const dispatch = useDispatch();
  const { currentStrategy, availableIndicators, availableOperators } = useSelector((state: RootState) => state.strategy);
  
  const [newCondition, setNewCondition] = useState({
    leftIndicator: '',
    leftPeriod: 20,
    leftPriceType: 'close',
    operator: '',
    rightType: 'indicator',
    rightIndicator: '',
    rightPeriod: 20,
    rightPriceType: 'close',
    rightValue: 0,
  });

  if (!currentStrategy) {
    return null;
  }

  const conditions = conditionType === 'buy' ? currentStrategy.buyConditions : currentStrategy.sellConditions;

  const handleAddCondition = () => {
    if (!newCondition.leftIndicator || !newCondition.operator) {
      return;
    }

    const condition = {
      id: `condition_${Date.now()}`,
      leftOperand: {
        type: 'indicator' as const,
        indicator: newCondition.leftIndicator,
        period: newCondition.leftPeriod,
        priceType: newCondition.leftPriceType as 'open' | 'high' | 'low' | 'close',
      },
      operator: availableOperators.find(op => op.type === newCondition.operator)!,
      rightOperand: newCondition.rightType === 'indicator' ? {
        type: 'indicator' as const,
        indicator: newCondition.rightIndicator,
        period: newCondition.rightPeriod,
        priceType: newCondition.rightPriceType as 'open' | 'high' | 'low' | 'close',
      } : newCondition.rightType === 'price' ? {
        type: 'price' as const,
        priceType: newCondition.rightPriceType as 'open' | 'high' | 'low' | 'close',
      } : {
        type: 'value' as const,
        value: newCondition.rightValue,
      },
      enabled: true,
    };

    if (conditionType === 'buy') {
      dispatch(strategyActions.addBuyCondition(condition));
    } else {
      dispatch(strategyActions.addSellCondition(condition));
    }

    // Reset form
    setNewCondition({
      leftIndicator: '',
      leftPeriod: 20,
      leftPriceType: 'close',
      operator: '',
      rightType: 'indicator',
      rightIndicator: '',
      rightPeriod: 20,
      rightPriceType: 'close',
      rightValue: 0,
    });
  };

  const handleRemoveCondition = (conditionId: string) => {
    dispatch(strategyActions.removeCondition({ conditionId, conditionType }));
  };

  const handleUpdateCondition = (conditionId: string, updates: any) => {
    dispatch(strategyActions.updateCondition({ conditionId, conditionType, updates }));
  };

  const formatConditionText = (condition: any) => {
    const leftText = condition.leftOperand.type === 'indicator' 
      ? `${condition.leftOperand.indicator}(${condition.leftOperand.period})`
      : condition.leftOperand.type === 'price'
      ? condition.leftOperand.priceType.toUpperCase()
      : condition.leftOperand.value;

    const rightText = condition.rightOperand.type === 'indicator'
      ? `${condition.rightOperand.indicator}(${condition.rightOperand.period})`
      : condition.rightOperand.type === 'price'
      ? condition.rightOperand.priceType.toUpperCase()
      : condition.rightOperand.value;

    return `${leftText} ${condition.operator.label} ${rightText}`;
  };

  return (
    <Box>
      <Box sx={{ display: 'flex', alignItems: 'center', mb: 3 }}>
        {conditionType === 'buy' ? (
          <TrendingUpIcon color="success" sx={{ mr: 1 }} />
        ) : (
          <TrendingDownIcon color="error" sx={{ mr: 1 }} />
        )}
        <Typography variant="h6">
          {conditionType === 'buy' ? 'Buy' : 'Sell'} Conditions
        </Typography>
      </Box>

      {conditions.length === 0 && (
        <Alert severity="info" sx={{ mb: 3 }}>
          No {conditionType} conditions configured. Add conditions to define when to {conditionType} assets.
        </Alert>
      )}

      {/* Existing Conditions */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        {conditions.map((condition: any, index: number) => (
          <Grid item xs={12} key={condition.id}>
            <Card variant="outlined">
              <CardContent sx={{ display: 'flex', alignItems: 'center', py: 2 }}>
                <DragIcon sx={{ mr: 2, color: 'text.secondary', cursor: 'grab' }} />
                
                <Box sx={{ flex: 1 }}>
                  <Typography variant="body1" sx={{ fontFamily: 'monospace' }}>
                    {formatConditionText(condition)}
                  </Typography>
                  <Typography variant="caption" color="textSecondary">
                    Condition {index + 1}
                  </Typography>
                </Box>

                <Chip
                  label={condition.enabled ? 'Enabled' : 'Disabled'}
                  color={condition.enabled ? 'success' : 'default'}
                  size="small"
                  onClick={() => handleUpdateCondition(condition.id, { enabled: !condition.enabled })}
                  sx={{ mr: 1, cursor: 'pointer' }}
                />

                <IconButton
                  onClick={() => handleRemoveCondition(condition.id)}
                  color="error"
                  size="small"
                >
                  <DeleteIcon />
                </IconButton>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>

      <Divider sx={{ my: 3 }} />

      {/* Add New Condition */}
      <Paper sx={{ p: 3 }}>
        <Typography variant="subtitle1" gutterBottom>
          Add New Condition
        </Typography>

        <Grid container spacing={2} alignItems="center">
          {/* Left Operand */}
          <Grid item xs={12} sm={2}>
            <FormControl fullWidth size="small">
              <InputLabel>Indicator</InputLabel>
              <Select
                value={newCondition.leftIndicator}
                onChange={(e) => setNewCondition({ ...newCondition, leftIndicator: e.target.value })}
                label="Indicator"
              >
                {availableIndicators.map((indicator) => (
                  <MenuItem key={indicator} value={indicator}>
                    {indicator}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>

          <Grid item xs={12} sm={1}>
            <TextField
              fullWidth
              size="small"
              label="Period"
              type="number"
              value={newCondition.leftPeriod}
              onChange={(e) => setNewCondition({ ...newCondition, leftPeriod: parseInt(e.target.value) || 20 })}
            />
          </Grid>

          {/* Operator */}
          <Grid item xs={12} sm={2}>
            <FormControl fullWidth size="small">
              <InputLabel>Operator</InputLabel>
              <Select
                value={newCondition.operator}
                onChange={(e) => setNewCondition({ ...newCondition, operator: e.target.value })}
                label="Operator"
              >
                {availableOperators.map((op) => (
                  <MenuItem key={op.type} value={op.type}>
                    {op.label}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>

          {/* Right Operand Type */}
          <Grid item xs={12} sm={2}>
            <FormControl fullWidth size="small">
              <InputLabel>Compare To</InputLabel>
              <Select
                value={newCondition.rightType}
                onChange={(e) => setNewCondition({ ...newCondition, rightType: e.target.value })}
                label="Compare To"
              >
                <MenuItem value="indicator">Indicator</MenuItem>
                <MenuItem value="price">Price</MenuItem>
                <MenuItem value="value">Value</MenuItem>
              </Select>
            </FormControl>
          </Grid>

          {/* Right Operand */}
          <Grid item xs={12} sm={3}>
            {newCondition.rightType === 'indicator' ? (
              <Box sx={{ display: 'flex', gap: 1 }}>
                <FormControl fullWidth size="small">
                  <InputLabel>Indicator</InputLabel>
                  <Select
                    value={newCondition.rightIndicator}
                    onChange={(e) => setNewCondition({ ...newCondition, rightIndicator: e.target.value })}
                    label="Indicator"
                  >
                    {availableIndicators.map((indicator) => (
                      <MenuItem key={indicator} value={indicator}>
                        {indicator}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
                <TextField
                  size="small"
                  label="Period"
                  type="number"
                  value={newCondition.rightPeriod}
                  onChange={(e) => setNewCondition({ ...newCondition, rightPeriod: parseInt(e.target.value) || 20 })}
                  sx={{ width: 80 }}
                />
              </Box>
            ) : newCondition.rightType === 'price' ? (
              <FormControl fullWidth size="small">
                <InputLabel>Price Type</InputLabel>
                <Select
                  value={newCondition.rightPriceType}
                  onChange={(e) => setNewCondition({ ...newCondition, rightPriceType: e.target.value })}
                  label="Price Type"
                >
                  <MenuItem value="open">Open</MenuItem>
                  <MenuItem value="high">High</MenuItem>
                  <MenuItem value="low">Low</MenuItem>
                  <MenuItem value="close">Close</MenuItem>
                </Select>
              </FormControl>
            ) : (
              <TextField
                fullWidth
                size="small"
                label="Value"
                type="number"
                value={newCondition.rightValue}
                onChange={(e) => setNewCondition({ ...newCondition, rightValue: parseFloat(e.target.value) || 0 })}
              />
            )}
          </Grid>

          {/* Add Button */}
          <Grid item xs={12} sm={2}>
            <Button
              fullWidth
              variant="contained"
              color="primary"
              startIcon={<AddIcon />}
              onClick={handleAddCondition}
              disabled={!newCondition.leftIndicator || !newCondition.operator}
            >
              Add Condition
            </Button>
          </Grid>
        </Grid>

        {conditions.length > 0 && (
          <Alert severity="info" sx={{ mt: 2 }}>
            Multiple conditions will be combined with AND logic. All conditions must be true for a {conditionType} signal.
          </Alert>
        )}
      </Paper>
    </Box>
  );
};

export default ConditionBuilder;
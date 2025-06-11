import React, { useState, useEffect } from 'react';
import {
  Box,
  Paper,
  Typography,
  TextField,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Switch,
  FormControlLabel,
  Chip,
  Grid,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  Alert,
  Divider,
} from '@mui/material';
import {
  ExpandMore as ExpandMoreIcon,
  PlayArrow as PlayIcon,
  Save as SaveIcon,
  Code as CodeIcon,
  Help as HelpIcon,
} from '@mui/icons-material';
import { useSelector, useDispatch } from 'react-redux';
import { RootState } from '../../store/store';
import {
  closeScriptEditor,
  addCustomScript,
  updateCustomScript,
  CustomScript,
} from '../../store/slices/strategySlice';

const SCRIPT_TEMPLATES = {
  momentum_filter: {
    name: 'Momentum Filter',
    code: `# Momentum-based entry filter
def check_momentum(price_data, period=14):
    """
    Calculate momentum and return buy/sell signals
    
    Args:
        price_data: Dictionary with 'close', 'high', 'low', 'volume'
        period: Lookback period for momentum calculation
    
    Returns:
        dict: {'signal': 'buy'|'sell'|'hold', 'strength': 0-1}
    """
    
    # Calculate momentum
    momentum = (price_data['close'][-1] / price_data['close'][-period]) - 1
    
    # Volume confirmation
    avg_volume = sum(price_data['volume'][-10:]) / 10
    volume_ratio = price_data['volume'][-1] / avg_volume
    
    # Generate signals
    if momentum > 0.02 and volume_ratio > 1.5:
        return {'signal': 'buy', 'strength': min(momentum * 10, 1.0)}
    elif momentum < -0.02 and volume_ratio > 1.5:
        return {'signal': 'sell', 'strength': min(abs(momentum) * 10, 1.0)}
    else:
        return {'signal': 'hold', 'strength': 0}

# Main execution
result = check_momentum(market_data, period=params.get('period', 14))
`,
    parameters: { period: 14 }
  },
  volatility_filter: {
    name: 'Volatility Filter',
    code: `# Volatility-based position sizing
def calculate_position_size(price_data, account_balance, risk_percent=2):
    """
    Calculate position size based on volatility (ATR)
    
    Args:
        price_data: Market data dictionary
        account_balance: Account balance
        risk_percent: Risk percentage per trade
    
    Returns:
        dict: {'position_size': float, 'stop_distance': float}
    """
    
    # Calculate ATR (Average True Range)
    high = price_data['high']
    low = price_data['low']
    close = price_data['close']
    
    true_ranges = []
    for i in range(1, min(14, len(high))):
        tr1 = high[i] - low[i]
        tr2 = abs(high[i] - close[i-1])
        tr3 = abs(low[i] - close[i-1])
        true_ranges.append(max(tr1, tr2, tr3))
    
    atr = sum(true_ranges) / len(true_ranges) if true_ranges else 0
    
    # Calculate position size
    if atr > 0:
        risk_amount = account_balance * (risk_percent / 100)
        stop_distance = atr * 2  # 2x ATR stop
        position_size = risk_amount / stop_distance
    else:
        position_size = 0
        stop_distance = 0
    
    return {
        'position_size': position_size,
        'stop_distance': stop_distance,
        'atr': atr
    }

# Main execution
result = calculate_position_size(
    market_data, 
    account_balance=params.get('balance', 100000),
    risk_percent=params.get('risk_percent', 2)
)
`,
    parameters: { balance: 100000, risk_percent: 2 }
  },
  custom_indicator: {
    name: 'Custom Indicator',
    code: `# Custom technical indicator
def custom_rsi_divergence(price_data, rsi_period=14):
    """
    Detect RSI divergence patterns
    
    Args:
        price_data: Market data dictionary
        rsi_period: RSI calculation period
    
    Returns:
        dict: {'divergence': 'bullish'|'bearish'|'none', 'confidence': 0-1}
    """
    
    # Calculate RSI
    closes = price_data['close']
    if len(closes) < rsi_period + 1:
        return {'divergence': 'none', 'confidence': 0}
    
    gains = []
    losses = []
    
    for i in range(1, len(closes)):
        change = closes[i] - closes[i-1]
        if change > 0:
            gains.append(change)
            losses.append(0)
        else:
            gains.append(0)
            losses.append(abs(change))
    
    # Simple RSI calculation
    if len(gains) >= rsi_period:
        avg_gain = sum(gains[-rsi_period:]) / rsi_period
        avg_loss = sum(losses[-rsi_period:]) / rsi_period
        
        if avg_loss == 0:
            rsi = 100
        else:
            rs = avg_gain / avg_loss
            rsi = 100 - (100 / (1 + rs))
    else:
        rsi = 50
    
    # Check for divergence (simplified)
    recent_price_high = max(closes[-5:])
    recent_rsi_value = rsi
    
    if recent_price_high == closes[-1] and rsi < 70:
        return {'divergence': 'bearish', 'confidence': 0.7}
    elif closes[-1] < recent_price_high and rsi > recent_rsi_value:
        return {'divergence': 'bullish', 'confidence': 0.6}
    else:
        return {'divergence': 'none', 'confidence': 0}

# Main execution
result = custom_rsi_divergence(market_data, rsi_period=params.get('rsi_period', 14))
`,
    parameters: { rsi_period: 14 }
  }
};

const ScriptEditor: React.FC = () => {
  const dispatch = useDispatch();
  const state = useSelector((state: RootState) => state.strategy);
  const scriptEditor = (state as any).scriptEditor || { isOpen: false, currentScript: null };
  const currentStrategy = state.currentStrategy;
  
  const [scriptName, setScriptName] = useState('');
  const [scriptCode, setScriptCode] = useState('');
  const [scriptLanguage, setScriptLanguage] = useState<'python' | 'javascript'>('python');
  const [scriptParameters, setScriptParameters] = useState<Record<string, any>>({});
  const [isEnabled, setIsEnabled] = useState(true);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [showHelp, setShowHelp] = useState(false);

  useEffect(() => {
    if (scriptEditor.currentScript) {
      const script = scriptEditor.currentScript;
      setScriptName(script.name);
      setScriptCode(script.code);
      setScriptLanguage(script.language);
      setScriptParameters(script.parameters);
      setIsEnabled(script.enabled);
    } else {
      // Reset form for new script
      setScriptName('');
      setScriptCode('');
      setScriptLanguage('python');
      setScriptParameters({});
      setIsEnabled(true);
    }
  }, [scriptEditor.currentScript]);

  const handleClose = () => {
    dispatch(closeScriptEditor());
    setValidationError(null);
  };

  const handleSave = () => {
    if (!scriptName.trim()) {
      setValidationError('Script name is required');
      return;
    }

    if (!scriptCode.trim()) {
      setValidationError('Script code is required');
      return;
    }

    const script: CustomScript = {
      id: scriptEditor.currentScript?.id || `script_${Date.now()}`,
      name: scriptName.trim(),
      code: scriptCode,
      language: scriptLanguage,
      parameters: scriptParameters,
      enabled: isEnabled,
    };

    if (scriptEditor.currentScript) {
      dispatch(updateCustomScript({
        scriptId: scriptEditor.currentScript.id,
        updates: script
      }));
    } else {
      dispatch(addCustomScript(script));
    }

    handleClose();
  };

  const handleLoadTemplate = (templateKey: keyof typeof SCRIPT_TEMPLATES) => {
    const template = SCRIPT_TEMPLATES[templateKey];
    setScriptName(template.name);
    setScriptCode(template.code);
    setScriptParameters(template.parameters);
  };

  const handleParameterChange = (key: string, value: any) => {
    setScriptParameters(prev => ({
      ...prev,
      [key]: value
    }));
  };

  const validateScript = () => {
    // Basic validation for Python-like syntax
    const lines = scriptCode.split('\n');
    const errors: string[] = [];

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (line && !line.startsWith('#')) {
        // Check for basic Python syntax
        if (line.includes('def ') && !line.endsWith(':')) {
          errors.push(`Line ${i + 1}: Function definition should end with ':'`);
        }
        if (line.includes('if ') && !line.endsWith(':')) {
          errors.push(`Line ${i + 1}: If statement should end with ':'`);
        }
      }
    }

    if (errors.length > 0) {
      setValidationError(errors.join('\n'));
    } else {
      setValidationError(null);
    }
  };

  return (
    <Dialog
      open={scriptEditor.isOpen}
      onClose={handleClose}
      maxWidth="lg"
      fullWidth
      PaperProps={{ sx: { height: '90vh' } }}
    >
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <CodeIcon />
        <Typography variant="h6">
          {scriptEditor.currentScript ? 'Edit Custom Script' : 'Create Custom Script'}
        </Typography>
        <Button
          size="small"
          startIcon={<HelpIcon />}
          onClick={() => setShowHelp(!showHelp)}
        >
          Help
        </Button>
      </DialogTitle>

      <DialogContent sx={{ p: 2 }}>
        {showHelp && (
          <Alert severity="info" sx={{ mb: 2 }}>
            <Typography variant="body2">
              Create custom trading logic using Python-like syntax. Your script has access to:
              <br />• <code>market_data</code>: Dictionary with 'close', 'high', 'low', 'volume' arrays
              <br />• <code>params</code>: Your script parameters
              <br />• <code>account_balance</code>: Current account balance
              <br />• Return a <code>result</code> dictionary with your analysis
            </Typography>
          </Alert>
        )}

        <Grid container spacing={2}>
          <Grid item xs={12} md={6}>
            <TextField
              fullWidth
              label="Script Name"
              value={scriptName}
              onChange={(e) => setScriptName(e.target.value)}
              sx={{ mb: 2 }}
            />
          </Grid>
          <Grid item xs={12} md={3}>
            <FormControl fullWidth sx={{ mb: 2 }}>
              <InputLabel>Language</InputLabel>
              <Select
                value={scriptLanguage}
                onChange={(e) => setScriptLanguage(e.target.value as 'python' | 'javascript')}
              >
                <MenuItem value="python">Python</MenuItem>
                <MenuItem value="javascript">JavaScript</MenuItem>
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12} md={3}>
            <FormControlLabel
              control={
                <Switch
                  checked={isEnabled}
                  onChange={(e) => setIsEnabled(e.target.checked)}
                />
              }
              label="Enabled"
              sx={{ mb: 2 }}
            />
          </Grid>
        </Grid>

        {/* Script Templates */}
        <Accordion sx={{ mb: 2 }}>
          <AccordionSummary expandIcon={<ExpandMoreIcon />}>
            <Typography>Load Template</Typography>
          </AccordionSummary>
          <AccordionDetails>
            <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
              {Object.entries(SCRIPT_TEMPLATES).map(([key, template]) => (
                <Chip
                  key={key}
                  label={template.name}
                  onClick={() => handleLoadTemplate(key as keyof typeof SCRIPT_TEMPLATES)}
                  variant="outlined"
                  clickable
                />
              ))}
            </Box>
          </AccordionDetails>
        </Accordion>

        {/* Code Editor */}
        <Box sx={{ mb: 2 }}>
          <Typography variant="subtitle2" gutterBottom>
            Script Code
          </Typography>
          <TextField
            fullWidth
            multiline
            rows={15}
            value={scriptCode}
            onChange={(e) => setScriptCode(e.target.value)}
            onBlur={validateScript}
            variant="outlined"
            sx={{
              '& .MuiInputBase-input': {
                fontFamily: 'monospace',
                fontSize: '0.875rem',
              },
            }}
            placeholder="# Enter your Python-like script here..."
          />
        </Box>

        {/* Parameters */}
        <Accordion>
          <AccordionSummary expandIcon={<ExpandMoreIcon />}>
            <Typography>Script Parameters</Typography>
          </AccordionSummary>
          <AccordionDetails>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {Object.entries(scriptParameters).map(([key, value]) => (
                <TextField
                  key={key}
                  label={key}
                  value={value}
                  onChange={(e) => {
                    const newValue = isNaN(Number(e.target.value)) 
                      ? e.target.value 
                      : Number(e.target.value);
                    handleParameterChange(key, newValue);
                  }}
                  size="small"
                />
              ))}
              <Button
                variant="outlined"
                size="small"
                onClick={() => {
                  const paramName = prompt('Parameter name:');
                  if (paramName) {
                    handleParameterChange(paramName, '');
                  }
                }}
              >
                Add Parameter
              </Button>
            </Box>
          </AccordionDetails>
        </Accordion>

        {validationError && (
          <Alert severity="error" sx={{ mt: 2 }}>
            <Typography variant="body2" component="pre">
              {validationError}
            </Typography>
          </Alert>
        )}
      </DialogContent>

      <DialogActions sx={{ p: 2, gap: 1 }}>
        <Button onClick={handleClose}>
          Cancel
        </Button>
        <Button
          variant="outlined"
          startIcon={<PlayIcon />}
          onClick={validateScript}
        >
          Validate
        </Button>
        <Button
          variant="contained"
          startIcon={<SaveIcon />}
          onClick={handleSave}
          disabled={!scriptName.trim() || !scriptCode.trim()}
        >
          Save Script
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default ScriptEditor;
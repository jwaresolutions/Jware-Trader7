import React from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Typography,
  Alert
} from '@mui/material';

interface SimplePerformanceAnalyticsProps {
  backtestId: string;
  onClose: () => void;
}

const SimplePerformanceAnalytics: React.FC<SimplePerformanceAnalyticsProps> = ({ 
  backtestId, 
  onClose 
}) => {
  return (
    <Dialog open={true} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>
        Performance Analytics
      </DialogTitle>
      <DialogContent>
        <Alert severity="info" sx={{ mb: 2 }}>
          Advanced Performance Analytics for Backtest ID: {backtestId}
        </Alert>
        <Typography variant="body1">
          This is a simplified version of the Performance Analytics component. 
          The full implementation includes:
        </Typography>
        <ul>
          <li>Comprehensive performance metrics (Sharpe, Sortino, Calmar ratios)</li>
          <li>Risk analysis and drawdown calculations</li>
          <li>Trade-by-trade analysis</li>
          <li>Visual performance reports</li>
          <li>Benchmark comparison capabilities</li>
        </ul>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
      </DialogActions>
    </Dialog>
  );
};

export { SimplePerformanceAnalytics };
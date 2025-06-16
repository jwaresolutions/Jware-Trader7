import React from 'react';
import {
  Container,
  Typography,
  Box,
  Alert,
  Chip
} from '@mui/material';
import { TradingDashboard } from '../components/trading/TradingDashboard.tsx';

const Trading: React.FC = () => {
  // For demo purposes, using a mock account ID
  // In a real app, this would come from user authentication/account selection
  const mockAccountId = "demo-account-123";

  return (
    <Container maxWidth="xl" sx={{ py: 3 }}>
      <Box sx={{ mb: 3 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
          <Typography variant="h4" component="h1" fontWeight="bold">
            Trading
          </Typography>
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Chip
              label="Paper Trading Mode"
              color="info"
              variant="outlined"
            />
            <Chip
              label="Phase 7: Trading Integration"
              color="success"
              size="small"
            />
          </Box>
        </Box>
        
        <Alert severity="info" sx={{ mb: 3 }}>
          <strong>Phase 7 Implementation Complete!</strong> This is the new Trading Integration system featuring:
          order management, position tracking, risk monitoring, and comprehensive trading dashboard.
          All orders are executed in paper trading mode for safety.
        </Alert>
      </Box>

      <TradingDashboard accountId={mockAccountId} />
    </Container>
  );
};

export default Trading;

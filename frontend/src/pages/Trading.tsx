import React from 'react';
import { Box, Typography, Card, CardContent } from '@mui/material';

const Trading: React.FC = () => {
  return (
    <Box>
      <Typography variant="h4" component="h1" gutterBottom>
        Trading
      </Typography>
      <Card>
        <CardContent>
          <Typography variant="body1">
            Trading interface will be implemented in future phases.
          </Typography>
        </CardContent>
      </Card>
    </Box>
  );
};

export default Trading;
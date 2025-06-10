import React from 'react';
import { Box, Typography, Card, CardContent } from '@mui/material';

const Portfolio: React.FC = () => {
  return (
    <Box>
      <Typography variant="h4" component="h1" gutterBottom>
        Portfolio
      </Typography>
      <Card>
        <CardContent>
          <Typography variant="body1">
            Portfolio page content will be implemented in future phases.
          </Typography>
        </CardContent>
      </Card>
    </Box>
  );
};

export default Portfolio;
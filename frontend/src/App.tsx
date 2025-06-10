import React from 'react';
import { Box, Typography, Container } from '@mui/material';

function App() {
  return (
    <Container maxWidth="lg" sx={{ mt: 4, mb: 4 }}>
      <Box sx={{ textAlign: 'center' }}>
        <Typography variant="h2" component="h1" gutterBottom>
          JWare Trader7
        </Typography>
        <Typography variant="h5" component="h2" gutterBottom>
          Automated Stock Trading Platform
        </Typography>
        <Typography variant="body1" color="text.secondary">
          Frontend application is running successfully!
        </Typography>
      </Box>
    </Container>
  );
}

export default App;
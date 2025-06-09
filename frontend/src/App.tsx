import React from 'react';
import { Routes, Route } from 'react-router-dom';
import { Box } from '@mui/material';

import { Layout } from './components/Layout/Layout';
import { Dashboard } from './pages/Dashboard/Dashboard';
import { Strategies } from './pages/Strategies/Strategies';
import { Backtesting } from './pages/Backtesting/Backtesting';
import { Trading } from './pages/Trading/Trading';
import { Portfolio } from './pages/Portfolio/Portfolio';
import { Analytics } from './pages/Analytics/Analytics';

function App() {
  return (
    <Box sx={{ display: 'flex', height: '100vh' }}>
      <Layout>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/strategies" element={<Strategies />} />
          <Route path="/backtesting" element={<Backtesting />} />
          <Route path="/trading" element={<Trading />} />
          <Route path="/portfolio" element={<Portfolio />} />
          <Route path="/analytics" element={<Analytics />} />
        </Routes>
      </Layout>
    </Box>
  );
}

export default App;
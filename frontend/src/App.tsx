import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import { useSelector } from 'react-redux';
import { RootState } from './store/store';

// Components
import Layout from './components/layout/Layout.tsx';
import ErrorBoundary from './components/common/ErrorBoundary.tsx';

// Pages
import Dashboard from './pages/Dashboard.tsx';
import Portfolio from './pages/Portfolio.tsx';
import Trading from './pages/Trading.tsx';
import ChartsPage from './pages/Charts.tsx';
import Strategies from './pages/Strategies.tsx';
import Backtesting from './pages/Backtesting.tsx';

// Test Components
import ChartLayoutFixTest from './components/charts/ChartLayoutFixTest.tsx';
import ResizeDragTest from './components/charts/ResizeDragTest.tsx';


const History = () => (
  <div>
    <h1>History</h1>
    <p>Trading history will be implemented in Phase 7</p>
  </div>
);

const Settings = () => (
  <div style={{ padding: '16px' }}>
    <h1>Settings</h1>
    <p>Settings page is functional. Configuration options will be expanded in future phases.</p>
  </div>
);

const Notifications = () => (
  <div>
    <h1>Notifications</h1>
    <p>Notifications management will be implemented in future phases</p>
  </div>
);

function App() {
  const { theme: themeMode } = useSelector((state: RootState) => state.ui);

  // Create dynamic theme based on user preference
  const theme = createTheme({
    palette: {
      mode: themeMode,
      primary: {
        main: '#1976d2',
      },
      secondary: {
        main: '#dc004e',
      },
      background: {
        default: themeMode === 'light' ? '#f5f5f5' : '#121212',
        paper: themeMode === 'light' ? '#ffffff' : '#1e1e1e',
      },
    },
    typography: {
      fontFamily: '"Roboto", "Helvetica", "Arial", sans-serif',
      h1: {
        fontSize: '2.5rem',
        fontWeight: 500,
      },
      h2: {
        fontSize: '2rem',
        fontWeight: 500,
      },
      h3: {
        fontSize: '1.75rem',
        fontWeight: 500,
      },
    },
    components: {
      MuiButton: {
        styleOverrides: {
          root: {
            textTransform: 'none',
          },
        },
      },
    },
  });

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <ErrorBoundary>
        <Routes>
          {/* Main app routes */}
          <Route
            path="/"
            element={
              <Layout>
                <Dashboard />
              </Layout>
            }
          />

          <Route
            path="/portfolio"
            element={
              <Layout>
                <Portfolio />
              </Layout>
            }
          />

          <Route
            path="/trading"
            element={
              <Layout>
                <Trading />
              </Layout>
            }
          />

          <Route
            path="/charts"
            element={
              <Layout>
                <ChartsPage />
              </Layout>
            }
          />

          <Route
            path="/strategies"
            element={
              <Layout>
                <Strategies />
              </Layout>
            }
          />

          <Route
            path="/backtesting"
            element={
              <Layout>
                <Backtesting />
              </Layout>
            }
          />

          <Route
            path="/history"
            element={
              <Layout>
                <History />
              </Layout>
            }
          />

          <Route
            path="/settings"
            element={
              <Layout>
                <Settings />
              </Layout>
            }
          />

          <Route
            path="/notifications"
            element={
              <Layout>
                <Notifications />
              </Layout>
            }
          />

          <Route
            path="/chart-test"
            element={
              <Layout>
                <ChartLayoutFixTest />
              </Layout>
            }
          />

          <Route
            path="/resize-test"
            element={
              <Layout>
                <ResizeDragTest />
              </Layout>
            }
          />

          {/* Catch all route - redirect to dashboard */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </ErrorBoundary>
    </ThemeProvider>
  );
}

export default App;
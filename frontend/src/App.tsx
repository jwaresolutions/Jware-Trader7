import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import { useSelector } from 'react-redux';
import { RootState } from './store/store';

// Components
import Layout from './components/layout/Layout.tsx';
import ProtectedRoute from './components/auth/ProtectedRoute.tsx';
import ErrorBoundary from './components/common/ErrorBoundary.tsx';

// Pages
import Dashboard from './pages/Dashboard.tsx';
import Portfolio from './pages/Portfolio.tsx';
import Trading from './pages/Trading.tsx';
import ChartsPage from './pages/Charts.tsx';
import LoginPage from './pages/LoginPage.tsx';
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
          {/* Public route - Login */}
          <Route
            path="/login"
            element={
              <ProtectedRoute requireAuth={false}>
                <LoginPage />
              </ProtectedRoute>
            }
          />

          {/* Protected routes - Main app */}
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <Layout>
                  <Dashboard />
                </Layout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/portfolio"
            element={
              <ProtectedRoute>
                <Layout>
                  <Portfolio />
                </Layout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/trading"
            element={
              <ProtectedRoute>
                <Layout>
                  <Trading />
                </Layout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/charts"
            element={
              <ProtectedRoute>
                <Layout>
                  <ChartsPage />
                </Layout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/strategies"
            element={
              <ProtectedRoute>
                <Layout>
                  <Strategies />
                </Layout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/backtesting"
            element={
              <ProtectedRoute>
                <Layout>
                  <Backtesting />
                </Layout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/history"
            element={
              <ProtectedRoute>
                <Layout>
                  <History />
                </Layout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/settings"
            element={
              <ProtectedRoute>
                <Layout>
                  <Settings />
                </Layout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/notifications"
            element={
              <ProtectedRoute>
                <Layout>
                  <Notifications />
                </Layout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/chart-test"
            element={
              <ProtectedRoute>
                <Layout>
                  <ChartLayoutFixTest />
                </Layout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/resize-test"
            element={
              <ProtectedRoute>
                <Layout>
                  <ResizeDragTest />
                </Layout>
              </ProtectedRoute>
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
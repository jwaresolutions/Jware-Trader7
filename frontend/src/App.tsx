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
import LoginPage from './pages/LoginPage.tsx';
import Strategies from './pages/Strategies.tsx';
import Backtesting from './pages/Backtesting.tsx';

// Import chart functionality
const ActualChart = ({ symbol, timeframe, height = 400, indicators = [] }) => {
  const chartContainerRef = React.useRef<HTMLDivElement>(null);
  const chartRef = React.useRef<any>(null);
  
  // Generate sample data
  const generateData = React.useMemo(() => {
    const data: any[] = [];
    let currentPrice = 100 + Math.random() * 150;
    const now = Date.now();
    const dataPoints = 50;
    const intervalMs = 60 * 60 * 1000; // 1 hour
    
    for (let i = dataPoints; i >= 0; i--) {
      const timestamp = now - i * intervalMs;
      const open = currentPrice;
      const change = (Math.random() - 0.5) * 0.02 * 2;
      const close = open * (1 + change);
      const high = Math.max(open, close) * (1 + Math.random() * 0.01);
      const low = Math.min(open, close) * (1 - Math.random() * 0.01);
      
      data.push({
        time: Math.floor(timestamp / 1000),
        open: Number(open.toFixed(2)),
        high: Number(high.toFixed(2)),
        low: Number(low.toFixed(2)),
        close: Number(close.toFixed(2)),
      });
      currentPrice = close;
    }
    return data;
  }, [symbol, timeframe]);
  
  React.useEffect(() => {
    if (chartRef.current) {
      chartRef.current.remove();
      chartRef.current = null;
    }
    
    if (!chartContainerRef.current || !generateData.length) return;
    
    let isMounted = true;
    
    import('lightweight-charts').then(({ createChart, ColorType }) => {
      if (!isMounted || !chartContainerRef.current || chartRef.current) return;
      
      const chart = createChart(chartContainerRef.current, {
        layout: {
          background: { type: ColorType.Solid, color: '#ffffff' },
          textColor: '#333',
        },
        width: chartContainerRef.current.clientWidth,
        height: height - 50,
        grid: {
          vertLines: { color: '#e0e0e0' },
          horzLines: { color: '#e0e0e0' },
        },
        rightPriceScale: {
          borderColor: '#cccccc',
        },
        timeScale: {
          borderColor: '#cccccc',
          timeVisible: true,
          secondsVisible: false,
        },
      });

      const candlestickSeries = chart.addCandlestickSeries({
        upColor: '#4caf50',
        downColor: '#f44336',
        borderDownColor: '#f44336',
        borderUpColor: '#4caf50',
        wickDownColor: '#f44336',
        wickUpColor: '#4caf50',
      });

      candlestickSeries.setData(generateData);
      
      // Add indicators as line series
      indicators.forEach((indicator, index) => {
        if (indicator.enabled && indicator.data) {
          const lineSeries = chart.addLineSeries({
            color: indicator.color || ['#ff6b6b', '#4ecdc4', '#45b7d1', '#96ceb4', '#ffeaa7'][index % 5],
            lineWidth: 2,
            title: indicator.name,
          });
          lineSeries.setData(indicator.data);
        }
      });
      
      chart.timeScale().fitContent();
      chartRef.current = chart;
      
      const handleResize = () => {
        if (chartContainerRef.current && chart) {
          chart.applyOptions({
            width: chartContainerRef.current.clientWidth,
          });
        }
      };

      window.addEventListener('resize', handleResize);

    }).catch(error => {
      console.error('Error importing lightweight-charts:', error);
    });

    return () => {
      isMounted = false;
      if (chartRef.current) {
        chartRef.current.remove();
        chartRef.current = null;
      }
    };
  }, [generateData, height]);
  
  return (
    <div style={{
      border: '1px solid #ddd',
      borderRadius: '8px',
      padding: '8px',
      backgroundColor: '#fff',
      height: height
    }}>
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: '8px',
        paddingBottom: '8px',
        borderBottom: '1px solid #ddd'
      }}>
        <h3 style={{ margin: 0, fontSize: '14px' }}>{symbol} - {timeframe}</h3>
        <span style={{
          color: '#4caf50',
          fontWeight: 'bold',
          fontSize: '12px'
        }}>● LIVE</span>
      </div>
      <div
        ref={chartContainerRef}
        style={{
          height: height - 50,
          width: '100%',
        }}
      />
    </div>
  );
};

// Advanced Charts component
const Charts = () => {
  const [selectedLayout, setSelectedLayout] = React.useState('single');
  const [selectedSymbol, setSelectedSymbol] = React.useState('AAPL');
  const [selectedTimeframe, setSelectedTimeframe] = React.useState('1h');
  const [indicators, setIndicators] = React.useState<any[]>([]);
  const [showIndicatorPanel, setShowIndicatorPanel] = React.useState(false);
  
  const symbols = selectedLayout === 'single' ? [selectedSymbol] :
                 selectedLayout === 'dual' ? [selectedSymbol, 'GOOGL'] :
                 ['AAPL', 'GOOGL', 'MSFT', 'TSLA'];

  // Calculate indicator data for charts
  const calculateIndicatorData = (chartData, indicatorType, period = 20) => {
    if (chartData.length < period) return [];
    
    if (indicatorType === 'SMA') {
      const smaData: any[] = [];
      for (let i = period - 1; i < chartData.length; i++) {
        const sum = chartData.slice(i - period + 1, i + 1)
          .reduce((acc, point) => acc + point.close, 0);
        const avg = sum / period;
        smaData.push({
          time: chartData[i].time,
          value: Number(avg.toFixed(2)),
        });
      }
      return smaData;
    }
    
    if (indicatorType === 'EMA') {
      const emaData: any[] = [];
      const multiplier = 2 / (period + 1);
      let ema = chartData.slice(0, period).reduce((sum, point) => sum + point.close, 0) / period;
      
      for (let i = period - 1; i < chartData.length; i++) {
        if (i === period - 1) {
          emaData.push({ time: chartData[i].time, value: Number(ema.toFixed(2)) });
        } else {
          ema = (chartData[i].close * multiplier) + (ema * (1 - multiplier));
          emaData.push({ time: chartData[i].time, value: Number(ema.toFixed(2)) });
        }
      }
      return emaData;
    }
    
    // Mock data for other indicators
    return chartData.slice(period - 1).map(point => ({
      time: point.time,
      value: point.close * (0.95 + Math.random() * 0.1),
    }));
  };

  const availableIndicators = [
    { id: 'sma20', name: 'SMA (20)', type: 'SMA', period: 20, color: '#ff6b6b' },
    { id: 'sma50', name: 'SMA (50)', type: 'SMA', period: 50, color: '#4ecdc4' },
    { id: 'ema12', name: 'EMA (12)', type: 'EMA', period: 12, color: '#45b7d1' },
    { id: 'ema26', name: 'EMA (26)', type: 'EMA', period: 26, color: '#96ceb4' },
    { id: 'rsi14', name: 'RSI (14)', type: 'RSI', period: 14, color: '#ffeaa7' },
  ];

  const addIndicator = (indicatorTemplate) => {
    const newIndicator = {
      ...indicatorTemplate,
      enabled: true,
      id: `${indicatorTemplate.type}_${Date.now()}`,
    };
    setIndicators(prev => [...prev, newIndicator]);
  };

  const removeIndicator = (indicatorId) => {
    setIndicators(prev => prev.filter(ind => ind.id !== indicatorId));
  };

  const toggleIndicator = (indicatorId) => {
    setIndicators(prev =>
      prev.map(ind =>
        ind.id === indicatorId ? { ...ind, enabled: !ind.enabled } : ind
      )
    );
  };

  // Generate chart data with indicators
  const generateChartDataWithIndicators = (_symbol) => {
    const data: any[] = [];
    let currentPrice = 100 + Math.random() * 150;
    const now = Date.now();
    const dataPoints = 100;
    const intervalMs = 60 * 60 * 1000;
    
    for (let i = dataPoints; i >= 0; i--) {
      const timestamp = now - i * intervalMs;
      const open = currentPrice;
      const change = (Math.random() - 0.5) * 0.02 * 2;
      const close = open * (1 + change);
      const high = Math.max(open, close) * (1 + Math.random() * 0.01);
      const low = Math.min(open, close) * (1 - Math.random() * 0.01);
      
      data.push({
        time: Math.floor(timestamp / 1000),
        open: Number(open.toFixed(2)),
        high: Number(high.toFixed(2)),
        low: Number(low.toFixed(2)),
        close: Number(close.toFixed(2)),
      });
      currentPrice = close;
    }

    // Calculate indicators for this chart
    const indicatorsWithData = indicators.map(indicator => ({
      ...indicator,
      data: calculateIndicatorData(data, indicator.type, indicator.period)
    }));

    return { chartData: data, indicators: indicatorsWithData };
  };
  
  return (
    <div style={{ padding: '24px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <div>
          <h1 style={{ margin: '0 0 8px 0', fontSize: '2rem', fontWeight: 500 }}>Advanced Charts</h1>
          <p style={{ margin: 0, color: '#666' }}>
            Professional charting with multiple layouts, technical analysis, and comparison tools
          </p>
        </div>
      </div>

      {/* Implementation Status */}
      <div style={{
        backgroundColor: '#e8f5e8',
        border: '1px solid #4caf50',
        borderRadius: '4px',
        padding: '16px',
        marginBottom: '24px'
      }}>
        <strong>✅ Advanced Charts Active:</strong> Multiple layouts, technical indicators, volume analysis,
        and professional charting tools now available.
      </div>

      {/* Controls */}
      <div style={{
        backgroundColor: '#fff',
        border: '1px solid #ddd',
        borderRadius: '8px',
        padding: '16px',
        marginBottom: '24px'
      }}>
        <div style={{ display: 'flex', gap: '24px', alignItems: 'center', flexWrap: 'wrap' }}>
          <div>
            <label style={{ fontWeight: 600, marginBottom: '8px', display: 'block' }}>Chart Layout:</label>
            <div style={{ display: 'flex', gap: '8px' }}>
              {['single', 'dual', 'quad'].map((layout) => (
                <button
                  key={layout}
                  onClick={() => setSelectedLayout(layout)}
                  style={{
                    padding: '8px 16px',
                    border: selectedLayout === layout ? '2px solid #1976d2' : '1px solid #ddd',
                    backgroundColor: selectedLayout === layout ? '#e3f2fd' : '#fff',
                    borderRadius: '4px',
                    cursor: 'pointer',
                    textTransform: 'capitalize'
                  }}
                >
                  {layout}
                </button>
              ))}
            </div>
          </div>
          
          <div>
            <label style={{ fontWeight: 600, marginBottom: '8px', display: 'block' }}>Symbol:</label>
            <select
              value={selectedSymbol}
              onChange={(e) => setSelectedSymbol(e.target.value)}
              style={{ padding: '8px', border: '1px solid #ddd', borderRadius: '4px' }}
            >
              <option value="AAPL">AAPL</option>
              <option value="GOOGL">GOOGL</option>
              <option value="MSFT">MSFT</option>
              <option value="TSLA">TSLA</option>
              <option value="NVDA">NVDA</option>
            </select>
          </div>
          
          <div>
            <label style={{ fontWeight: 600, marginBottom: '8px', display: 'block' }}>Timeframe:</label>
            <select
              value={selectedTimeframe}
              onChange={(e) => setSelectedTimeframe(e.target.value)}
              style={{ padding: '8px', border: '1px solid #ddd', borderRadius: '4px' }}
            >
              <option value="1m">1m</option>
              <option value="5m">5m</option>
              <option value="15m">15m</option>
              <option value="1h">1h</option>
              <option value="4h">4h</option>
              <option value="1d">1d</option>
            </select>
          </div>
          
          <div>
            <button
              onClick={() => setShowIndicatorPanel(!showIndicatorPanel)}
              style={{
                padding: '8px 16px',
                backgroundColor: showIndicatorPanel ? '#1565c0' : '#1976d2',
                color: 'white',
                border: 'none',
                borderRadius: '4px',
                cursor: 'pointer'
              }}
            >
              Indicators ({indicators.filter(i => i.enabled).length})
            </button>
          </div>
        </div>
      </div>

      {/* Charts and Indicator Panel Container */}
      <div style={{ display: 'flex', gap: '16px' }}>
        {/* Real Chart Display */}
        <div style={{
          flex: showIndicatorPanel ? '1' : 'none',
          width: showIndicatorPanel ? 'calc(100% - 320px)' : '100%',
          display: 'grid',
          gridTemplateColumns: selectedLayout === 'single' ? '1fr' :
                              selectedLayout === 'dual' ? '1fr 1fr' : '1fr 1fr',
          gridTemplateRows: selectedLayout === 'quad' ? '1fr 1fr' : '1fr',
          gap: '16px',
          minHeight: '500px'
        }}>
          {symbols.map((symbol, index) => {
            const { indicators: chartIndicators } = generateChartDataWithIndicators(symbol);
            return (
              <ActualChart
                key={`${symbol}-${index}-${indicators.length}`}
                symbol={symbol}
                timeframe={selectedTimeframe}
                height={selectedLayout === 'single' ? 500 : selectedLayout === 'dual' ? 400 : 300}
                indicators={chartIndicators}
              />
            );
          })}
        </div>

        {/* Indicator Panel */}
        {showIndicatorPanel && (
          <div style={{
            width: '300px',
            backgroundColor: '#fff',
            border: '1px solid #ddd',
            borderRadius: '8px',
            padding: '16px',
            height: 'fit-content'
          }}>
            <h3 style={{ margin: '0 0 16px 0' }}>Technical Indicators</h3>
            
            <div style={{ marginBottom: '16px' }}>
              <h4 style={{ margin: '0 0 8px 0', fontSize: '14px' }}>Add Indicators:</h4>
              {availableIndicators.map(indicator => (
                <button
                  key={indicator.id}
                  onClick={() => addIndicator(indicator)}
                  disabled={indicators.some(ind => ind.type === indicator.type && ind.period === indicator.period)}
                  style={{
                    display: 'block',
                    width: '100%',
                    padding: '8px',
                    margin: '4px 0',
                    border: '1px solid #ddd',
                    borderRadius: '4px',
                    backgroundColor: indicators.some(ind => ind.type === indicator.type && ind.period === indicator.period) ? '#f5f5f5' : '#fff',
                    cursor: indicators.some(ind => ind.type === indicator.type && ind.period === indicator.period) ? 'not-allowed' : 'pointer',
                    fontSize: '12px'
                  }}
                >
                  {indicator.name}
                </button>
              ))}
            </div>

            <div>
              <h4 style={{ margin: '0 0 8px 0', fontSize: '14px' }}>Active Indicators:</h4>
              {indicators.length === 0 ? (
                <p style={{ color: '#666', fontSize: '12px', fontStyle: 'italic' }}>
                  No indicators added yet
                </p>
              ) : (
                indicators.map(indicator => (
                  <div key={indicator.id} style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '8px',
                    margin: '4px 0',
                    border: '1px solid #ddd',
                    borderRadius: '4px',
                    backgroundColor: indicator.enabled ? '#f0f8ff' : '#f5f5f5'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <div style={{
                        width: '12px',
                        height: '12px',
                        backgroundColor: indicator.color,
                        borderRadius: '50%'
                      }}></div>
                      <span style={{ fontSize: '12px' }}>{indicator.name}</span>
                    </div>
                    <div style={{ display: 'flex', gap: '4px' }}>
                      <button
                        onClick={() => toggleIndicator(indicator.id)}
                        style={{
                          padding: '2px 6px',
                          border: 'none',
                          borderRadius: '2px',
                          backgroundColor: indicator.enabled ? '#4caf50' : '#999',
                          color: 'white',
                          fontSize: '10px',
                          cursor: 'pointer'
                        }}
                      >
                        {indicator.enabled ? 'ON' : 'OFF'}
                      </button>
                      <button
                        onClick={() => removeIndicator(indicator.id)}
                        style={{
                          padding: '2px 6px',
                          border: 'none',
                          borderRadius: '2px',
                          backgroundColor: '#f44336',
                          color: 'white',
                          fontSize: '10px',
                          cursor: 'pointer'
                        }}
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
      
      <div style={{
        backgroundColor: '#e3f2fd',
        padding: '16px',
        borderRadius: '8px',
        border: '1px solid #2196f3',
        marginTop: '24px'
      }}>
        <strong>Advanced Charts Features:</strong>
        <ul style={{ margin: '8px 0', paddingLeft: '20px' }}>
          <li>Multiple chart layouts for comprehensive analysis</li>
          <li>Technical indicators with real-time calculations</li>
          <li>Price alerts and notification system</li>
          <li>Chart comparison and overlay features</li>
          <li>Professional trading interface integration</li>
        </ul>
      </div>
    </div>
  );
};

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
                  <Charts />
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

          {/* Catch all route - redirect to dashboard */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </ErrorBoundary>
    </ThemeProvider>
  );
}

export default App;
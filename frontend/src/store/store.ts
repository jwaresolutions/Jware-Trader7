import { configureStore, createSlice } from '@reduxjs/toolkit';

// Auth slice
const authSlice = createSlice({
  name: 'auth',
  initialState: {
    user: null,
    isAuthenticated: false,
    isLoading: false,
    error: null,
  },
  reducers: {
    loginStart: (state) => {
      state.isLoading = true;
      state.error = null;
    },
    loginSuccess: (state, action) => {
      state.isLoading = false;
      state.isAuthenticated = true;
      state.user = action.payload;
      state.error = null;
    },
    loginFailure: (state, action) => {
      state.isLoading = false;
      state.isAuthenticated = false;
      state.user = null;
      state.error = action.payload;
    },
    logout: (state) => {
      state.isAuthenticated = false;
      state.user = null;
      state.error = null;
    },
    clearError: (state) => {
      state.error = null;
    },
  },
});

// Market Data slice
const marketDataSlice = createSlice({
  name: 'marketData',
  initialState: {
    quotes: {} as Record<string, any>,
    watchlist: [] as string[],
    chartData: {} as Record<string, any[]>,
    isLoading: false,
    error: null as string | null,
    lastUpdated: null as string | null,
  },
  reducers: {
    fetchMarketDataStart: (state) => {
      state.isLoading = true;
      state.error = null;
    },
    fetchMarketDataSuccess: (state, action) => {
      state.isLoading = false;
      action.payload.forEach((quote: any) => {
        state.quotes[quote.symbol] = quote;
      });
      state.lastUpdated = new Date().toISOString();
      state.error = null;
    },
    fetchMarketDataFailure: (state, action) => {
      state.isLoading = false;
      state.error = action.payload;
    },
    updateQuote: (state, action) => {
      state.quotes[action.payload.symbol] = action.payload;
      state.lastUpdated = new Date().toISOString();
    },
    addToWatchlist: (state, action) => {
      if (!state.watchlist.includes(action.payload)) {
        state.watchlist.push(action.payload);
      }
    },
    removeFromWatchlist: (state, action) => {
      state.watchlist = state.watchlist.filter((symbol: string) => symbol !== action.payload);
    },
    setChartData: (state, action) => {
      state.chartData[action.payload.symbol] = action.payload.data;
    },
    clearMarketError: (state) => {
      state.error = null;
    },
  },
});

// Trading slice
const tradingSlice = createSlice({
  name: 'trading',
  initialState: {
    positions: [] as any[],
    orders: [] as any[],
    portfolio: {
      totalValue: 0,
      cash: 0,
      dayPnL: 0,
      totalPnL: 0,
      buyingPower: 0,
    },
    isLoading: false,
    error: null as string | null,
    lastUpdated: null as string | null,
  },
  reducers: {
    fetchTradingDataStart: (state) => {
      state.isLoading = true;
      state.error = null;
    },
    fetchTradingDataSuccess: (state, action) => {
      state.isLoading = false;
      state.positions = action.payload.positions;
      state.orders = action.payload.orders;
      state.portfolio = action.payload.portfolio;
      state.lastUpdated = new Date().toISOString();
      state.error = null;
    },
    fetchTradingDataFailure: (state, action) => {
      state.isLoading = false;
      state.error = action.payload;
    },
    updatePortfolio: (state, action) => {
      state.portfolio = action.payload;
      state.lastUpdated = new Date().toISOString();
    },
    addOrder: (state, action) => {
      state.orders.unshift(action.payload);
    },
    updateOrder: (state, action) => {
      const index = state.orders.findIndex((order: any) => order.id === action.payload.id);
      if (index !== -1) {
        state.orders[index] = action.payload;
      }
    },
    updatePosition: (state, action) => {
      const index = state.positions.findIndex((pos: any) => pos.id === action.payload.id);
      if (index !== -1) {
        state.positions[index] = action.payload;
      } else {
        state.positions.push(action.payload);
      }
    },
    removePosition: (state, action) => {
      state.positions = state.positions.filter((pos: any) => pos.id !== action.payload);
    },
    clearTradingError: (state) => {
      state.error = null;
    },
  },
});

// UI slice
const uiSlice = createSlice({
  name: 'ui',
  initialState: {
    theme: 'dark' as 'light' | 'dark',
    sidebarOpen: true,
    notifications: [] as any[],
    isLoading: {} as Record<string, boolean>,
    selectedSymbol: null as string | null,
    chartTimeframe: '1D' as '1D' | '5D' | '1M' | '3M' | '6M' | '1Y',
  },
  reducers: {
    setTheme: (state, action) => {
      state.theme = action.payload;
    },
    toggleSidebar: (state) => {
      state.sidebarOpen = !state.sidebarOpen;
    },
    setSidebarOpen: (state, action) => {
      state.sidebarOpen = action.payload;
    },
    addNotification: (state, action) => {
      const notification = {
        ...action.payload,
        id: Date.now().toString(),
        timestamp: new Date().toISOString(),
      };
      state.notifications.unshift(notification);
    },
    removeNotification: (state, action) => {
      state.notifications = state.notifications.filter(
        (notification: any) => notification.id !== action.payload
      );
    },
    clearNotifications: (state) => {
      state.notifications = [];
    },
    setLoading: (state, action) => {
      state.isLoading[action.payload.key] = action.payload.loading;
    },
    setSelectedSymbol: (state, action) => {
      state.selectedSymbol = action.payload;
    },
    setChartTimeframe: (state, action) => {
      state.chartTimeframe = action.payload;
    },
  },
});

export const store = configureStore({
  reducer: {
    auth: authSlice.reducer,
    marketData: marketDataSlice.reducer,
    trading: tradingSlice.reducer,
    ui: uiSlice.reducer,
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;

// Export actions for easy access
export const authActions = authSlice.actions;
export const marketDataActions = marketDataSlice.actions;
export const tradingActions = tradingSlice.actions;
export const uiActions = uiSlice.actions;
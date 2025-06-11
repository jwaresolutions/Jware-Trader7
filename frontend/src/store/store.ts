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

// Strategy slice
const strategySlice = createSlice({
  name: 'strategy',
  initialState: {
    strategies: [] as any[],
    currentStrategy: null as any,
    isBuilderOpen: false,
    selectedConditionId: null as string | null,
    draggedCondition: null as any,
    availableIndicators: ['SMA', 'EMA', 'RSI', 'MACD', 'Bollinger Bands', 'Stochastic', 'ATR', 'OBV'],
    availableOperators: [
      { type: 'greater_than', label: '>' },
      { type: 'less_than', label: '<' },
      { type: 'equals', label: '=' },
      { type: 'crosses_above', label: 'crosses above' },
      { type: 'crosses_below', label: 'crosses below' }
    ]
  },
  reducers: {
    openStrategyBuilder: (state) => {
      state.isBuilderOpen = true;
    },
    closeStrategyBuilder: (state) => {
      state.isBuilderOpen = false;
      state.currentStrategy = null;
      state.selectedConditionId = null;
    },
    createNewStrategy: (state, action) => {
      const newStrategy = {
        id: `strategy_${Date.now()}`,
        name: action.payload.name,
        description: action.payload.description,
        buyConditions: [],
        sellConditions: [],
        riskManagement: {
          stopLossType: 'percentage',
          stopLossValue: 2,
          takeProfitType: 'ratio',
          takeProfitValue: 2,
          positionSizeType: 'percentage',
          positionSizeValue: 5,
          maxPositions: 3
        },
        timeframe: '1h',
        symbols: ['AAPL'],
        isActive: false,
        created: new Date().toISOString(),
        lastModified: new Date().toISOString()
      };
      state.strategies.push(newStrategy);
      state.currentStrategy = newStrategy;
    },
    loadStrategy: (state, action) => {
      const strategy = state.strategies.find((s: any) => s.id === action.payload);
      if (strategy) {
        state.currentStrategy = { ...strategy };
      }
    },
    updateStrategyBasics: (state, action) => {
      if (state.currentStrategy) {
        Object.assign(state.currentStrategy, action.payload);
        state.currentStrategy.lastModified = new Date().toISOString();
      }
    },
    addBuyCondition: (state, action) => {
      if (state.currentStrategy) {
        state.currentStrategy.buyConditions.push(action.payload);
        state.currentStrategy.lastModified = new Date().toISOString();
      }
    },
    addSellCondition: (state, action) => {
      if (state.currentStrategy) {
        state.currentStrategy.sellConditions.push(action.payload);
        state.currentStrategy.lastModified = new Date().toISOString();
      }
    },
    updateCondition: (state, action) => {
      if (state.currentStrategy) {
        const conditions = action.payload.conditionType === 'buy'
          ? state.currentStrategy.buyConditions
          : state.currentStrategy.sellConditions;
        
        const index = conditions.findIndex((c: any) => c.id === action.payload.conditionId);
        if (index !== -1) {
          Object.assign(conditions[index], action.payload.updates);
          state.currentStrategy.lastModified = new Date().toISOString();
        }
      }
    },
    removeCondition: (state, action) => {
      if (state.currentStrategy) {
        if (action.payload.conditionType === 'buy') {
          state.currentStrategy.buyConditions = state.currentStrategy.buyConditions
            .filter((c: any) => c.id !== action.payload.conditionId);
        } else {
          state.currentStrategy.sellConditions = state.currentStrategy.sellConditions
            .filter((c: any) => c.id !== action.payload.conditionId);
        }
        state.currentStrategy.lastModified = new Date().toISOString();
      }
    },
    updateRiskManagement: (state, action) => {
      if (state.currentStrategy) {
        Object.assign(state.currentStrategy.riskManagement, action.payload);
        state.currentStrategy.lastModified = new Date().toISOString();
      }
    },
    saveStrategy: (state) => {
      if (state.currentStrategy) {
        const index = state.strategies.findIndex((s: any) => s.id === state.currentStrategy!.id);
        if (index !== -1) {
          state.strategies[index] = { ...state.currentStrategy };
        }
        state.currentStrategy.lastModified = new Date().toISOString();
      }
    },
    deleteStrategy: (state, action) => {
      state.strategies = state.strategies.filter((s: any) => s.id !== action.payload);
      if (state.currentStrategy?.id === action.payload) {
        state.currentStrategy = null;
      }
    },
    toggleStrategyActive: (state, action) => {
      const strategy = state.strategies.find((s: any) => s.id === action.payload);
      if (strategy) {
        strategy.isActive = !strategy.isActive;
        strategy.lastModified = new Date().toISOString();
      }
    },
    setSelectedCondition: (state, action) => {
      state.selectedConditionId = action.payload;
    },
    setDraggedCondition: (state, action) => {
      state.draggedCondition = action.payload;
    }
  }
});

export const store = configureStore({
  reducer: {
    auth: authSlice.reducer,
    marketData: marketDataSlice.reducer,
    trading: tradingSlice.reducer,
    ui: uiSlice.reducer,
    strategy: strategySlice.reducer,
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;

// Export actions for easy access
export const authActions = authSlice.actions;
export const marketDataActions = marketDataSlice.actions;
export const tradingActions = tradingSlice.actions;
export const uiActions = uiSlice.actions;
export const strategyActions = strategySlice.actions;
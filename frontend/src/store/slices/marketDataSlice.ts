import { createSlice, PayloadAction } from '@reduxjs/toolkit';

export interface MarketQuote {
  symbol: string;
  price: number;
  change: number;
  changePercent: number;
  volume: number;
  timestamp: string;
}

export interface ChartData {
  timestamp: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

interface MarketDataState {
  quotes: Record<string, MarketQuote>;
  watchlist: string[];
  chartData: Record<string, ChartData[]>;
  isLoading: boolean;
  error: string | null;
  lastUpdated: string | null;
}

const initialState: MarketDataState = {
  quotes: {},
  watchlist: [],
  chartData: {},
  isLoading: false,
  error: null,
  lastUpdated: null,
};

const marketDataSlice = createSlice({
  name: 'marketData',
  initialState,
  reducers: {
    fetchMarketDataStart: (state) => {
      state.isLoading = true;
      state.error = null;
    },
    fetchMarketDataSuccess: (state, action: PayloadAction<MarketQuote[]>) => {
      state.isLoading = false;
      action.payload.forEach(quote => {
        state.quotes[quote.symbol] = quote;
      });
      state.lastUpdated = new Date().toISOString();
      state.error = null;
    },
    fetchMarketDataFailure: (state, action: PayloadAction<string>) => {
      state.isLoading = false;
      state.error = action.payload;
    },
    updateQuote: (state, action: PayloadAction<MarketQuote>) => {
      state.quotes[action.payload.symbol] = action.payload;
      state.lastUpdated = new Date().toISOString();
    },
    addToWatchlist: (state, action: PayloadAction<string>) => {
      if (!state.watchlist.includes(action.payload)) {
        state.watchlist.push(action.payload);
      }
    },
    removeFromWatchlist: (state, action: PayloadAction<string>) => {
      state.watchlist = state.watchlist.filter(symbol => symbol !== action.payload);
    },
    setChartData: (state, action: PayloadAction<{ symbol: string; data: ChartData[] }>) => {
      state.chartData[action.payload.symbol] = action.payload.data;
    },
    clearError: (state) => {
      state.error = null;
    },
  },
});

export const {
  fetchMarketDataStart,
  fetchMarketDataSuccess,
  fetchMarketDataFailure,
  updateQuote,
  addToWatchlist,
  removeFromWatchlist,
  setChartData,
  clearError,
} = marketDataSlice.actions;

export default marketDataSlice.reducer;
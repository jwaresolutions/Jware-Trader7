import { createSlice, PayloadAction } from '@reduxjs/toolkit';

export interface Position {
  id: string;
  symbol: string;
  quantity: number;
  averagePrice: number;
  currentPrice: number;
  unrealizedPnL: number;
  realizedPnL: number;
  side: 'long' | 'short';
  openedAt: string;
}

export interface Order {
  id: string;
  symbol: string;
  quantity: number;
  price: number;
  side: 'buy' | 'sell';
  type: 'market' | 'limit' | 'stop' | 'stop_limit';
  status: 'pending' | 'filled' | 'cancelled' | 'rejected';
  createdAt: string;
  filledAt?: string;
}

export interface Portfolio {
  totalValue: number;
  cash: number;
  dayPnL: number;
  totalPnL: number;
  buyingPower: number;
}

interface TradingState {
  positions: Position[];
  orders: Order[];
  portfolio: Portfolio;
  isLoading: boolean;
  error: string | null;
  lastUpdated: string | null;
}

const initialState: TradingState = {
  positions: [],
  orders: [],
  portfolio: {
    totalValue: 0,
    cash: 0,
    dayPnL: 0,
    totalPnL: 0,
    buyingPower: 0,
  },
  isLoading: false,
  error: null,
  lastUpdated: null,
};

const tradingSlice = createSlice({
  name: 'trading',
  initialState,
  reducers: {
    fetchTradingDataStart: (state) => {
      state.isLoading = true;
      state.error = null;
    },
    fetchTradingDataSuccess: (state, action: PayloadAction<{
      positions: Position[];
      orders: Order[];
      portfolio: Portfolio;
    }>) => {
      state.isLoading = false;
      state.positions = action.payload.positions;
      state.orders = action.payload.orders;
      state.portfolio = action.payload.portfolio;
      state.lastUpdated = new Date().toISOString();
      state.error = null;
    },
    fetchTradingDataFailure: (state, action: PayloadAction<string>) => {
      state.isLoading = false;
      state.error = action.payload;
    },
    updatePortfolio: (state, action: PayloadAction<Portfolio>) => {
      state.portfolio = action.payload;
      state.lastUpdated = new Date().toISOString();
    },
    addOrder: (state, action: PayloadAction<Order>) => {
      state.orders.unshift(action.payload);
    },
    updateOrder: (state, action: PayloadAction<Order>) => {
      const index = state.orders.findIndex(order => order.id === action.payload.id);
      if (index !== -1) {
        state.orders[index] = action.payload;
      }
    },
    updatePosition: (state, action: PayloadAction<Position>) => {
      const index = state.positions.findIndex(pos => pos.id === action.payload.id);
      if (index !== -1) {
        state.positions[index] = action.payload;
      } else {
        state.positions.push(action.payload);
      }
    },
    removePosition: (state, action: PayloadAction<string>) => {
      state.positions = state.positions.filter(pos => pos.id !== action.payload);
    },
    clearError: (state) => {
      state.error = null;
    },
  },
});

export const {
  fetchTradingDataStart,
  fetchTradingDataSuccess,
  fetchTradingDataFailure,
  updatePortfolio,
  addOrder,
  updateOrder,
  updatePosition,
  removePosition,
  clearError,
} = tradingSlice.actions;

export default tradingSlice.reducer;
import { createSlice, PayloadAction } from '@reduxjs/toolkit';

export type ThemeMode = 'light' | 'dark';
export type NotificationType = 'success' | 'error' | 'warning' | 'info';

export interface Notification {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  timestamp: string;
  autoHide?: boolean;
}

interface UiState {
  theme: ThemeMode;
  sidebarOpen: boolean;
  notifications: Notification[];
  isLoading: Record<string, boolean>;
  selectedSymbol: string | null;
  chartTimeframe: '1D' | '5D' | '1M' | '3M' | '6M' | '1Y';
}

const initialState: UiState = {
  theme: 'dark',
  sidebarOpen: true,
  notifications: [],
  isLoading: {},
  selectedSymbol: null,
  chartTimeframe: '1D',
};

const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    setTheme: (state, action: PayloadAction<ThemeMode>) => {
      state.theme = action.payload;
    },
    toggleSidebar: (state) => {
      state.sidebarOpen = !state.sidebarOpen;
    },
    setSidebarOpen: (state, action: PayloadAction<boolean>) => {
      state.sidebarOpen = action.payload;
    },
    addNotification: (state, action: PayloadAction<Omit<Notification, 'id' | 'timestamp'>>) => {
      const notification: Notification = {
        ...action.payload,
        id: Date.now().toString(),
        timestamp: new Date().toISOString(),
      };
      state.notifications.unshift(notification);
    },
    removeNotification: (state, action: PayloadAction<string>) => {
      state.notifications = state.notifications.filter(
        notification => notification.id !== action.payload
      );
    },
    clearNotifications: (state) => {
      state.notifications = [];
    },
    setLoading: (state, action: PayloadAction<{ key: string; loading: boolean }>) => {
      state.isLoading[action.payload.key] = action.payload.loading;
    },
    setSelectedSymbol: (state, action: PayloadAction<string | null>) => {
      state.selectedSymbol = action.payload;
    },
    setChartTimeframe: (state, action: PayloadAction<'1D' | '5D' | '1M' | '3M' | '6M' | '1Y'>) => {
      state.chartTimeframe = action.payload;
    },
  },
});

export const {
  setTheme,
  toggleSidebar,
  setSidebarOpen,
  addNotification,
  removeNotification,
  clearNotifications,
  setLoading,
  setSelectedSymbol,
  setChartTimeframe,
} = uiSlice.actions;

export default uiSlice.reducer;
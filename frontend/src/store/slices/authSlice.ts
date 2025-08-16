import { createSlice, PayloadAction } from '@reduxjs/toolkit';

export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
}

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
}

// In single-user mode, we're always authenticated
const initialState: AuthState = {
  user: {
    id: 'single_user',
    email: 'trader@local',
    firstName: 'Trader',
    lastName: '7'
  },
  isAuthenticated: true,
  isLoading: false,
  error: null,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    // In single-user mode, these actions don't change the state
    loginStart: (state) => state,
    loginSuccess: (state) => state,
    loginFailure: (state) => state,
    logout: (state) => state,
    clearError: (state) => state,
  },
});

export const { loginStart, loginSuccess, loginFailure, logout, clearError } = authSlice.actions;
export default authSlice.reducer;
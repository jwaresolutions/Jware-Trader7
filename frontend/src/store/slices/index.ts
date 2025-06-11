export { default as authReducer } from './authSlice';
export { default as marketDataReducer } from './marketDataSlice';
export { default as tradingReducer } from './tradingSlice';
export { default as uiReducer } from './uiSlice';
export { default as strategyReducer } from './strategySlice';

// Export individual slice actions with prefixes to avoid naming conflicts
export * as authActions from './authSlice';
export * as marketDataActions from './marketDataSlice';
export * as tradingActions from './tradingSlice';
export * as uiActions from './uiSlice';
export * as strategyActions from './strategySlice';
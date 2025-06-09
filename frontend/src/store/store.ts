import { configureStore } from '@reduxjs/toolkit';

// Placeholder store - will be expanded with actual slices
export const store = configureStore({
  reducer: {
    // Add reducers here as they are created
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
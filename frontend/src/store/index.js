import { configureStore } from '@reduxjs/toolkit';
import authReducer from './authSlice.js';
import meetingReducer from './meetingSlice.js';

export const store = configureStore({
  reducer: {
    auth: authReducer,
    meeting: meetingReducer,
  },
  middleware: (getDefault) =>
    getDefault({ serializableCheck: { ignoredActions: ['meeting/setStream'] } }),
});

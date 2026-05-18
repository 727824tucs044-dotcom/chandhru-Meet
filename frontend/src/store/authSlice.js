import { createSlice } from '@reduxjs/toolkit';

const stored = localStorage.getItem('sm_user');

const authSlice = createSlice({
  name: 'auth',
  initialState: {
    user: stored ? JSON.parse(stored) : null,
    accessToken: localStorage.getItem('sm_token') || null,
    isAuthenticated: !!stored,
    loading: false,
    error: null,
  },
  reducers: {
    setCredentials: (state, action) => {
      const { user, accessToken } = action.payload;
      state.user = user;
      state.accessToken = accessToken;
      state.isAuthenticated = true;
      state.error = null;
      localStorage.setItem('sm_user', JSON.stringify(user));
      localStorage.setItem('sm_token', accessToken);
    },
    updateUser: (state, action) => {
      state.user = { ...state.user, ...action.payload };
      localStorage.setItem('sm_user', JSON.stringify(state.user));
    },
    setToken: (state, action) => {
      state.accessToken = action.payload;
      localStorage.setItem('sm_token', action.payload);
    },
    setLoading: (state, action) => { state.loading = action.payload; },
    setError: (state, action) => { state.error = action.payload; },
    logout: (state) => {
      state.user = null;
      state.accessToken = null;
      state.isAuthenticated = false;
      localStorage.removeItem('sm_user');
      localStorage.removeItem('sm_token');
    },
  },
});

export const { setCredentials, updateUser, setToken, setLoading, setError, logout } = authSlice.actions;
export const selectAuth = (state) => state.auth;
export const selectUser = (state) => state.auth.user;
export const selectIsAuthenticated = (state) => state.auth.isAuthenticated;
export default authSlice.reducer;

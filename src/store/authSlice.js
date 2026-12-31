import { createSlice } from '@reduxjs/toolkit';

const initialState = {
  token: localStorage.getItem('token') || null,
  uid: localStorage.getItem('uid') || null,
  isAuthenticated: !!localStorage.getItem('token'),
  telegramConnected: false, // Will be fetched from backend later
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setCredentials: (state, action) => {
      state.token = action.payload.token;
      state.uid = action.payload.uid;
      state.isAuthenticated = true;
      localStorage.setItem('token', action.payload.token);
      localStorage.setItem('uid', action.payload.uid);
      if (action.payload.unqkey) {
        localStorage.setItem('unqkey', action.payload.unqkey);
      }
    },
    logout: (state) => {
      state.token = null;
      state.uid = null;
      state.isAuthenticated = false;
      state.telegramConnected = false;
      localStorage.removeItem('token');
      localStorage.removeItem('uid');
      localStorage.removeItem('unqkey');
    },
    setTelegramStatus: (state, action) => {
      state.telegramConnected = action.payload;
    }
  },
});

export const { setCredentials, logout, setTelegramStatus } = authSlice.actions;
export default authSlice.reducer;

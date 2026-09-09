import { create } from 'zustand';
import * as api from '../api/auth.api';

const STORAGE_KEY = 'iscore_auth_token';

const readStoredToken = () => {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
};

/**
 * One shared password for the admin app. There's no per-user identity here —
 * `token` is either present (logged in) or not.
 */
export const useAuthStore = create((set) => ({
  token: readStoredToken(),
  isLoading: false,
  error: null,

  login: async (password) => {
    set({ isLoading: true, error: null });
    try {
      const { token } = await api.login(password);
      try {
        localStorage.setItem(STORAGE_KEY, token);
      } catch {
        // Private browsing etc. — the token still works for this session,
        // it just won't survive a refresh.
      }
      set({ token, isLoading: false });
    } catch (error) {
      set({ error: error.message, isLoading: false });
      throw error;
    }
  },

  logout: () => {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Nothing to clean up if storage was never reachable.
    }
    set({ token: null });
  },
}));

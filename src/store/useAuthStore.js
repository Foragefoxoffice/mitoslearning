// src/store/useAuthStore.js
import { create } from "zustand";
import { setTokens, logout } from "../utils/api";

export const useAuthStore = create((set) => ({
  user: null,
  token: null,
  setUser: (user) => set({ user }),
  setToken: (token) => set({ token }),
  logout: async () => {
    await logout();
    set({ user: null, token: null });
  },
  login: async (loginData) => {
    const { accessToken, refreshToken, user } = loginData;
    await setTokens(accessToken, refreshToken, { userId: user.id, role: user.role });
    set({ user, token: accessToken });
  },
}));

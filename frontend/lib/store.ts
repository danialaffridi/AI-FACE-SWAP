import { create } from "zustand";
import { api, setToken } from "./api";
import type { User } from "./types";

interface AuthState {
  user: User | null;
  loading: boolean;
  initialized: boolean;
  init: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  register: (
    email: string,
    password: string,
    fullName?: string,
  ) => Promise<void>;
  logout: () => void;
  setUser: (user: User | null) => void;
}

export const useAuth = create<AuthState>((set) => ({
  user: null,
  loading: false,
  initialized: false,

  init: async () => {
    try {
      const user = await api.me();
      set({ user, initialized: true });
    } catch {
      setToken(null);
      set({ user: null, initialized: true });
    }
  },

  login: async (email, password) => {
    set({ loading: true });
    try {
      const res = await api.login(email, password);
      setToken(res.access_token);
      set({ user: res.user });
    } finally {
      set({ loading: false });
    }
  },

  register: async (email, password, fullName) => {
    set({ loading: true });
    try {
      const res = await api.register(email, password, fullName);
      setToken(res.access_token);
      set({ user: res.user });
    } finally {
      set({ loading: false });
    }
  },

  logout: () => {
    setToken(null);
    set({ user: null });
  },

  setUser: (user) => set({ user }),
}));

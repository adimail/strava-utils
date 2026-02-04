import { create } from "zustand";

interface AppState {
  isAuthenticated: boolean;
  user: { name: string; email: string } | null;
  setAuthenticated: (status: boolean) => void;
  logout: () => void;
}

export const useStore = create<AppState>((set) => ({
  isAuthenticated: false,
  user: null,
  setAuthenticated: (status) => set({ isAuthenticated: status }),
  logout: () => set({ isAuthenticated: false, user: null }),
}));

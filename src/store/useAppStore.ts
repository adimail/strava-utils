import { create } from "zustand";

interface AppState {
  isDrawerOpen: boolean;
  cameraResetVersion: number;
  toggleDrawer: (isOpen?: boolean) => void;
  triggerCameraReset: () => void;
}

export const useAppStore = create<AppState>((set) => ({
  isDrawerOpen: false,
  cameraResetVersion: 0,
  toggleDrawer: (isOpen) =>
    set((state) => ({ isDrawerOpen: isOpen ?? !state.isDrawerOpen })),
  triggerCameraReset: () =>
    set((state) => ({ cameraResetVersion: state.cameraResetVersion + 1 })),
}));

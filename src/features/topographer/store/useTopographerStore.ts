import { create } from "zustand";
import * as THREE from "three";
import { TrackMetadata } from "@/services/geometry";

export type LoadingPhase = "IDLE" | "TERRAIN" | "ROUTE" | "MAP" | "COMPLETE";

interface TopographerSettings {
  resolution: number;
  exaggeration: number;
  verticalExaggeration: number;
  routeWidth: number;
  routeHeight: number;
}

interface TopographerState {
  trackId: string | null;
  metadata: TrackMetadata | null;
  loadingPhase: LoadingPhase;
  elevationData: Float32Array | null;
  routePath: { x: number; y: number }[] | null;
  mapGeometries: Record<string, THREE.BufferGeometry>;
  settings: TopographerSettings;
  setTrackMetadata: (metadata: TrackMetadata) => void;
  setTrackId: (id: string) => void;
  setLoadingPhase: (phase: LoadingPhase) => void;
  initializeElevationData: (size: number, defaultValue: number) => void;
  updateElevationChunk: (indices: number[], elevations: number[]) => void;
  setRoutePath: (path: { x: number; y: number }[]) => void;
  setMapLayer: (key: string, geo: THREE.BufferGeometry) => void;
  updateSetting: <K extends keyof TopographerSettings>(
    key: K,
    value: TopographerSettings[K],
  ) => void;
}

export const useTopographerStore = create<TopographerState>((set) => ({
  trackId: null,
  metadata: null,
  loadingPhase: "IDLE",
  elevationData: null,
  routePath: null,
  mapGeometries: {},
  settings: {
    resolution: 128,
    exaggeration: 20,
    verticalExaggeration: 1.0,
    routeWidth: 15,
    routeHeight: 10,
  },
  setTrackMetadata: (metadata) =>
    set({
      metadata,
      trackId: metadata.trackId,
      mapGeometries: {},
      elevationData: null,
      routePath: null,
      loadingPhase: "TERRAIN",
    }),
  setTrackId: (trackId) => set({ trackId }),
  setLoadingPhase: (loadingPhase) => set({ loadingPhase }),
  initializeElevationData: (size, defaultValue) =>
    set({ elevationData: new Float32Array(size).fill(defaultValue) }),
  updateElevationChunk: (indices, elevations) =>
    set((state) => {
      if (!state.elevationData) return {};
      const newData = new Float32Array(state.elevationData);
      for (let i = 0; i < indices.length; i++) {
        newData[indices[i]] = elevations[i];
      }
      return { elevationData: newData };
    }),
  setRoutePath: (routePath) => set({ routePath }),
  setMapLayer: (key, geo) =>
    set((state) => ({
      mapGeometries: { ...state.mapGeometries, [key]: geo },
    })),
  updateSetting: (key, value) =>
    set((state) => ({
      settings: { ...state.settings, [key]: value },
    })),
}));

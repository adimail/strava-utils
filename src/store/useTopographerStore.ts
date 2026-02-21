import { create } from "zustand";
import * as THREE from "three";
import { TrackMetadata } from "@/services/geometry";

export type LoadingPhase =
  | "IDLE"
  | "PROCESSING"
  | "TERRAIN"
  | "ROUTE"
  | "MAP"
  | "COMPLETE";

interface TopographerSettings {
  resolution: number;
  exaggeration: number;
  verticalExaggeration: number;
  routeWidth: number;
  routeHeight: number;
  buildingsHeight: number;
  waterHeight: number;
}

interface TopographerState {
  trackId: string | null;
  metadata: TrackMetadata | null;
  visualScale: number;
  loadingPhase: LoadingPhase;
  elevationData: Float32Array | null;
  routePath: { x: number; y: number }[] | null;
  terrainGeometry: THREE.BufferGeometry | null;
  routeGeometry: THREE.BufferGeometry | null;
  mapGeometries: Record<string, THREE.BufferGeometry>;
  settings: TopographerSettings;
  hoveredPointIndex: number | null;
  isDrawerOpen: boolean;
  setTrackMetadata: (metadata: TrackMetadata) => void;
  setLoadingPhase: (phase: LoadingPhase) => void;
  initializeElevationData: (size: number, defaultValue: number) => void;
  updateElevationChunk: (indices: number[], elevations: number[]) => void;
  setRoutePath: (path: { x: number; y: number }[]) => void;
  setTerrain: (geo: THREE.BufferGeometry) => void;
  setRoute: (geo: THREE.BufferGeometry) => void;
  setMapLayer: (key: string, geo: THREE.BufferGeometry) => void;
  setHoveredPointIndex: (index: number | null) => void;
  setDrawerOpen: (isOpen: boolean) => void;
  updateSetting: <K extends keyof TopographerSettings>(
    key: K,
    value: TopographerSettings[K],
  ) => void;
  reset: () => void;
}

export const useTopographerStore = create<TopographerState>((set) => ({
  trackId: null,
  metadata: null,
  visualScale: 1,
  loadingPhase: "IDLE",
  elevationData: null,
  routePath: null,
  terrainGeometry: null,
  routeGeometry: null,
  mapGeometries: {},
  hoveredPointIndex: null,
  isDrawerOpen: false,
  settings: {
    resolution: 128,
    exaggeration: 50,
    verticalExaggeration: 1.0,
    routeWidth: 20,
    routeHeight: 40,
    buildingsHeight: 20,
    waterHeight: 2,
  },
  setTrackMetadata: (metadata) => {
    const TARGET_SIZE = 5000;
    const maxDim = Math.max(
      metadata.dimensions.width,
      metadata.dimensions.height,
    );
    const scale = TARGET_SIZE / maxDim;

    set({
      metadata,
      visualScale: scale,
      trackId: metadata.trackId,
      mapGeometries: {},
      elevationData: null,
      routePath: null,
      terrainGeometry: null,
      routeGeometry: null,
      loadingPhase: metadata.status === "ready" ? "TERRAIN" : "PROCESSING",
      hoveredPointIndex: null,
    });
  },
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
  setTerrain: (terrainGeometry) => set({ terrainGeometry }),
  setRoute: (routeGeometry) => set({ routeGeometry }),
  setMapLayer: (key, geo) =>
    set((state) => ({
      mapGeometries: { ...state.mapGeometries, [key]: geo },
    })),
  setHoveredPointIndex: (hoveredPointIndex) => set({ hoveredPointIndex }),
  setDrawerOpen: (isDrawerOpen) => set({ isDrawerOpen }),
  updateSetting: (key, value) =>
    set((state) => {
      const newState = { settings: { ...state.settings, [key]: value } };
      if (key === "resolution" && state.trackId) {
        state.terrainGeometry?.dispose();
        state.routeGeometry?.dispose();
        Object.values(state.mapGeometries).forEach((g) => g.dispose());

        return {
          ...newState,
          loadingPhase: "TERRAIN",
          elevationData: null,
          terrainGeometry: null,
          routeGeometry: null,
          mapGeometries: {},
          routePath: null,
          hoveredPointIndex: null,
        };
      }
      return newState;
    }),
  reset: () => {
    set((state) => {
      state.terrainGeometry?.dispose();
      state.routeGeometry?.dispose();
      Object.values(state.mapGeometries).forEach((g) => g.dispose());
      return {
        trackId: null,
        metadata: null,
        visualScale: 1,
        loadingPhase: "IDLE",
        elevationData: null,
        routePath: null,
        terrainGeometry: null,
        routeGeometry: null,
        mapGeometries: {},
        hoveredPointIndex: null,
        isDrawerOpen: false,
      };
    });
  },
}));

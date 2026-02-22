import { create } from "zustand";
import * as THREE from "three";
import {
  TrackMetadata,
  updateTrackLabels,
  updateTrackSettings,
} from "@/services/geometry";
import debounce from "lodash/debounce";

export type LoadingPhase =
  | "IDLE"
  | "PROCESSING"
  | "TERRAIN"
  | "ROUTE"
  | "MAP"
  | "COMPLETE";

export interface TextLabel {
  id: string;
  text: string;
  position: [number, number, number];
  rotation: [number, number, number, number];
  size: number;
  height: number;
  localRotation: number;
  sink: number;
}

export interface TopographerSettings {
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
  labels: TextLabel[];
  activeLabelId: string | null;
  placingLabelText: string | null;
  labelGeometries: Record<string, THREE.BufferGeometry>;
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
  syncSettings: () => void;
  addLabel: (label: TextLabel) => void;
  updateLabel: (
    id: string,
    updates: Partial<TextLabel>,
    sync?: boolean,
  ) => void;
  removeLabel: (id: string) => void;
  setPlacingLabelText: (text: string | null) => void;
  setActiveLabelId: (id: string | null) => void;
  setLabelGeometry: (id: string, geo: THREE.BufferGeometry) => void;
  reset: () => void;
}

const debouncedSyncSettings = debounce(
  (trackId: string, settings: TopographerSettings) => {
    updateTrackSettings(trackId, settings);
  },
  1000,
);

export const useTopographerStore = create<TopographerState>((set, get) => ({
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
  labels: [],
  activeLabelId: null,
  placingLabelText: null,
  labelGeometries: {},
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
      labels: metadata.labels || [],
      settings: metadata.settings || get().settings,
      activeLabelId: null,
      placingLabelText: null,
      labelGeometries: {},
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
  addLabel: (label) => {
    set((state) => ({ labels: [...state.labels, label] }));
    const state = get();
    if (state.trackId) updateTrackLabels(state.trackId, state.labels);
  },
  updateLabel: (id, updates, sync = true) => {
    set((state) => ({
      labels: state.labels.map((l) => (l.id === id ? { ...l, ...updates } : l)),
    }));
    if (sync) {
      const state = get();
      if (state.trackId) updateTrackLabels(state.trackId, state.labels);
    }
  },
  removeLabel: (id) => {
    set((state) => {
      const newGeos = { ...state.labelGeometries };
      if (newGeos[id]) {
        newGeos[id].dispose();
        delete newGeos[id];
      }
      return {
        labels: state.labels.filter((l) => l.id !== id),
        labelGeometries: newGeos,
        activeLabelId: state.activeLabelId === id ? null : state.activeLabelId,
      };
    });
    const state = get();
    if (state.trackId) updateTrackLabels(state.trackId, state.labels);
  },
  setPlacingLabelText: (text) => set({ placingLabelText: text }),
  setActiveLabelId: (id) => set({ activeLabelId: id }),
  setLabelGeometry: (id, geo) =>
    set((state) => ({
      labelGeometries: { ...state.labelGeometries, [id]: geo },
    })),
  syncSettings: () => {
    const { trackId, settings } = get();
    if (trackId) updateTrackSettings(trackId, settings);
  },
  updateSetting: (key, value) => {
    set((state) => {
      const newSettings = { ...state.settings, [key]: value };
      const newState = { settings: newSettings };

      if (state.trackId) {
        debouncedSyncSettings(state.trackId, newSettings);
      }

      if (key === "resolution" && state.trackId) {
        state.terrainGeometry?.dispose();
        state.routeGeometry?.dispose();
        Object.values(state.mapGeometries).forEach((g) => g.dispose());
        Object.values(state.labelGeometries).forEach((g) => g.dispose());

        return {
          ...newState,
          loadingPhase: "TERRAIN",
          elevationData: null,
          terrainGeometry: null,
          routeGeometry: null,
          mapGeometries: {},
          routePath: null,
          hoveredPointIndex: null,
          labels: [],
          activeLabelId: null,
          placingLabelText: null,
          labelGeometries: {},
        };
      }
      return newState;
    });
  },
  reset: () => {
    set((state) => {
      state.terrainGeometry?.dispose();
      state.routeGeometry?.dispose();
      Object.values(state.mapGeometries).forEach((g) => g.dispose());
      Object.values(state.labelGeometries).forEach((g) => g.dispose());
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
        labels: [],
        activeLabelId: null,
        placingLabelText: null,
        labelGeometries: {},
      };
    });
  },
}));

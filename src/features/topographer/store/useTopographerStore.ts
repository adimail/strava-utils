import { create } from "zustand";
import * as THREE from "three";

interface TopographerState {
  trackId: string | null;
  terrainGeometry: THREE.BufferGeometry | null;
  routeGeometry: THREE.BufferGeometry | null;
  mapGeometries: Record<string, THREE.BufferGeometry>;
  setTrackId: (id: string) => void;
  setTerrain: (geo: THREE.BufferGeometry) => void;
  setRoute: (geo: THREE.BufferGeometry) => void;
  setMapLayer: (key: string, geo: THREE.BufferGeometry) => void;
}

export const useTopographerStore = create<TopographerState>((set) => ({
  trackId: null,
  terrainGeometry: null,
  routeGeometry: null,
  mapGeometries: {},
  setTrackId: (trackId) => set({ trackId }),
  setTerrain: (terrainGeometry) => set({ terrainGeometry }),
  setRoute: (routeGeometry) => set({ routeGeometry }),
  setMapLayer: (key, geo) =>
    set((state) => ({
      mapGeometries: { ...state.mapGeometries, [key]: geo },
    })),
}));

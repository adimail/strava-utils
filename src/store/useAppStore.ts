import { create } from 'zustand';
import * as THREE from 'three';
import type { ParsedTrack } from '@/processors/gpx/parseGpx';
import type { ProjectionSystem } from '@/processors/projection/coordinateTransform';
import type { BoundingBox } from '@/processors/gpx/computeBoundingBox';

interface AppState {
  // Data State
  isProcessing: boolean;
  track: ParsedTrack | null;
  bbox: BoundingBox | null;
  projection: ProjectionSystem | null;
  
  // Geometry State (Refs)
  terrainGeometry: THREE.BufferGeometry | null;
  routeGeometry: THREE.BufferGeometry | null;

  // UI Parameters
  settings: {
    exaggeration: number;
    resolution: number;
    padding: number;
    baseHeight: number;
    mapboxToken: string;
  };

  // Actions
  setProcessing: (val: boolean) => void;
  loadGpx: (track: ParsedTrack, bbox: BoundingBox, proj: ProjectionSystem) => void;
  setGeometries: (terrain: THREE.BufferGeometry, route: THREE.BufferGeometry) => void;
  updateSetting: <K extends keyof AppState['settings']>(key: K, value: AppState['settings'][K]) => void;
  reset: () => void;
}

export const useAppStore = create<AppState>((set) => ({
  isProcessing: false,
  track: null,
  bbox: null,
  projection: null,
  terrainGeometry: null,
  routeGeometry: null,
  
  settings: {
    exaggeration: 1.5,
    resolution: 128, // Low res default for speed
    padding: 0.1,
    baseHeight: 5,
    mapboxToken: "", // User must provide
  },

  setProcessing: (isProcessing) => set({ isProcessing }),
  
  loadGpx: (track, bbox, projection) => set({ 
    track, 
    bbox, 
    projection,
    // Clear old geometries on new file load
    terrainGeometry: null, 
    routeGeometry: null 
  }),

  setGeometries: (terrainGeometry, routeGeometry) => set({ 
    terrainGeometry, 
    routeGeometry 
  }),

  updateSetting: (key, value) => set((state) => ({
    settings: { ...state.settings, [key]: value }
  })),

  reset: () => set({
    track: null,
    bbox: null,
    projection: null,
    terrainGeometry: null,
    routeGeometry: null,
  })
}));
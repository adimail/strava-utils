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
  elevationData: Float32Array | null;
  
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

  // View State
  isDrawerOpen: boolean;
  isCameraLocked: boolean;
  cameraResetVersion: number; // Increment to trigger reset

  // Actions
  setProcessing: (val: boolean) => void;
  loadGpx: (track: ParsedTrack, bbox: BoundingBox, proj: ProjectionSystem) => void;
  setElevationData: (data: Float32Array | null) => void;
  setGeometries: (terrain: THREE.BufferGeometry, route: THREE.BufferGeometry) => void;
  updateSetting: <K extends keyof AppState['settings']>(key: K, value: AppState['settings'][K]) => void;
  
  // View Actions
  toggleDrawer: (isOpen?: boolean) => void;
  setCameraLocked: (isLocked: boolean) => void;
  triggerCameraReset: () => void;
  
  reset: () => void;
}

export const useAppStore = create<AppState>((set) => ({
  isProcessing: false,
  track: null,
  bbox: null,
  projection: null,
  elevationData: null,
  terrainGeometry: null,
  routeGeometry: null,
  
  settings: {
    exaggeration: 1.5,
    resolution: 128,
    padding: 0.1,
    baseHeight: 5,
    mapboxToken: "",
  },

  isDrawerOpen: false,
  isCameraLocked: false,
  cameraResetVersion: 0,

  setProcessing: (isProcessing) => set({ isProcessing }),
  
  loadGpx: (track, bbox, projection) => set({ 
    track, 
    bbox, 
    projection,
    terrainGeometry: null, 
    routeGeometry: null,
    elevationData: null
  }),

  setElevationData: (data) => set({ elevationData: data }),

  setGeometries: (terrainGeometry, routeGeometry) => set({ 
    terrainGeometry, 
    routeGeometry 
  }),

  updateSetting: (key, value) => set((state) => ({
    settings: { ...state.settings, [key]: value }
  })),

  toggleDrawer: (isOpen) => set((state) => ({ 
    isDrawerOpen: isOpen ?? !state.isDrawerOpen 
  })),

  setCameraLocked: (isLocked) => set({ isCameraLocked: isLocked }),

  triggerCameraReset: () => set((state) => ({ 
    cameraResetVersion: state.cameraResetVersion + 1 
  })),

  reset: () => set({
    track: null,
    bbox: null,
    projection: null,
    terrainGeometry: null,
    routeGeometry: null,
    elevationData: null,
    isDrawerOpen: false,
    cameraResetVersion: 0
  })
}));

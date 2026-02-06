import { create } from 'zustand';
import * as THREE from 'three';
import type { ParsedTrack } from '@/processors/gpx/parseGpx';
import type { ProjectionSystem } from '@/processors/projection/coordinateTransform';
import type { BoundingBox } from '@/processors/gpx/computeBoundingBox';

interface ElevationGrid {
  data: Float32Array;
  resolution: number;
  totalChunks: number;
  completedChunks: number;
}

interface AppState {
  isProcessing: boolean;
  track: ParsedTrack | null;
  bbox: BoundingBox | null;
  projection: ProjectionSystem | null;
  terrainGeometry: THREE.BufferGeometry | null;
  routeGeometry: THREE.BufferGeometry | null;
  elevationGrid: ElevationGrid | null;
  isTerrainReady: boolean;
  minElevation: number;
  settings: { exaggeration: number; resolution: number; padding: number; baseHeight: number; };
  isDrawerOpen: boolean;
  isCameraLocked: boolean;
  cameraResetVersion: number;
  hoveredPointIndex: number | null;

  setProcessing: (val: boolean) => void;
  loadGpx: (track: ParsedTrack, bbox: BoundingBox, proj: ProjectionSystem) => void;
  setGeometries: (terrain: THREE.BufferGeometry, route: THREE.BufferGeometry) => void;
  updateSetting: <K extends keyof AppState['settings']>(key: K, value: AppState['settings'][K]) => void;
  initializeElevationGrid: (resolution: number, totalChunks: number) => void;
  updateElevationChunk: (indices: number[], elevations: Float32Array) => void;
  toggleDrawer: (isOpen?: boolean) => void;
  setCameraLocked: (isLocked: boolean) => void;
  triggerCameraReset: () => void;
  setHoveredPointIndex: (index: number | null) => void;
  reset: () => void;
}

export const useAppStore = create<AppState>((set) => ({
  isProcessing: false, track: null, bbox: null, projection: null, terrainGeometry: null,
  routeGeometry: null, elevationGrid: null, isTerrainReady: false, minElevation: Infinity,
  settings: { exaggeration: 50, resolution: 128, padding: 0.1, baseHeight: 20 },
  isDrawerOpen: false, isCameraLocked: false, cameraResetVersion: 0,
  hoveredPointIndex: null,

  setProcessing: (isProcessing) => set({ isProcessing }),
  loadGpx: (track, bbox, projection) => set({ 
    track, bbox, projection, terrainGeometry: null, routeGeometry: null, 
    elevationGrid: null, isTerrainReady: false, minElevation: track.stats.minEle, hoveredPointIndex: null
  }),
  setGeometries: (terrainGeometry, routeGeometry) => set({ terrainGeometry, routeGeometry }),
  updateSetting: (key, value) => set((state) => ({ settings: { ...state.settings, [key]: value } })),
  initializeElevationGrid: (resolution, totalChunks) => set((state) => ({
    isTerrainReady: false,
    elevationGrid: { data: new Float32Array(resolution * resolution).fill(state.minElevation), resolution, totalChunks, completedChunks: 0 }
  })),
  updateElevationChunk: (indices, elevations) => set((state) => {
    if (!state.elevationGrid) return state;
    const grid = { ...state.elevationGrid };
    let newMin = state.minElevation;
    indices.forEach((globalIdx, localIdx) => {
      const val = elevations[localIdx];
      grid.data[globalIdx] = val;
      if (val < newMin && val !== 0) newMin = val;
    });
    grid.completedChunks += 1;
    return { elevationGrid: grid, minElevation: newMin, isTerrainReady: true };
  }),
  toggleDrawer: (isOpen) => set((state) => ({ isDrawerOpen: isOpen ?? !state.isDrawerOpen })),
  setCameraLocked: (isLocked) => set({ isCameraLocked: isLocked }),
  triggerCameraReset: () => set((state) => ({ cameraResetVersion: state.cameraResetVersion + 1 })),
  setHoveredPointIndex: (hoveredPointIndex) => set({ hoveredPointIndex }),
  reset: () => set({
    track: null, bbox: null, projection: null, terrainGeometry: null, routeGeometry: null,
    elevationGrid: null, isTerrainReady: false, isDrawerOpen: false, cameraResetVersion: 0, 
    minElevation: Infinity, hoveredPointIndex: null
  })
}));
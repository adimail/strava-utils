import { create } from 'zustand';
import * as THREE from 'three';
import type { ParsedTrack } from '@/processors/gpx/parseGpx';
import type { ProjectionSystem } from '@/processors/projection/coordinateTransform';
import type { BoundingBox } from '@/processors/gpx/computeBoundingBox';
import type { TerrainBatch } from '@/services/terrain-streaming';

interface ElevationGrid {
  data: Float32Array;
  completedRows: Set<number>;
  resolution: number;
  totalBatches: number;
  completedBatches: number;
}

interface AppState {
  isProcessing: boolean;
  track: ParsedTrack | null;
  bbox: BoundingBox | null;
  projection: ProjectionSystem | null;
  elevationData: Float32Array | null;
  
  terrainGeometry: THREE.BufferGeometry | null;
  routeGeometry: THREE.BufferGeometry | null;

  elevationGrid: ElevationGrid | null;

  settings: {
    exaggeration: number;
    resolution: number;
    padding: number;
    baseHeight: number;
    mapboxToken: string;
  };

  isDrawerOpen: boolean;
  isCameraLocked: boolean;
  cameraResetVersion: number;

  setProcessing: (val: boolean) => void;
  loadGpx: (track: ParsedTrack, bbox: BoundingBox, proj: ProjectionSystem) => void;
  setElevationData: (data: Float32Array | null) => void;
  setGeometries: (terrain: THREE.BufferGeometry, route: THREE.BufferGeometry) => void;
  updateSetting: <K extends keyof AppState['settings']>(key: K, value: AppState['settings'][K]) => void;
  
  initializeElevationGrid: (resolution: number, totalBatches: number) => void;
  updateElevationBatch: (batch: TerrainBatch) => void;
  clearElevationGrid: () => void;
  
  toggleDrawer: (isOpen?: boolean) => void;
  setCameraLocked: (isLocked: boolean) => void;
  triggerCameraReset: () => void;
  
  reset: () => void;
}

export const useAppStore = create<AppState>((set, get) => ({
  isProcessing: false,
  track: null,
  bbox: null,
  projection: null,
  elevationData: null,
  terrainGeometry: null,
  routeGeometry: null,
  elevationGrid: null,
  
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
    elevationData: null,
    elevationGrid: null
  }),

  setElevationData: (data) => set({ elevationData: data }),

  setGeometries: (terrainGeometry, routeGeometry) => set({ 
    terrainGeometry, 
    routeGeometry 
  }),

  updateSetting: (key, value) => set((state) => ({
    settings: { ...state.settings, [key]: value }
  })),

  initializeElevationGrid: (resolution, totalBatches) => {
    const totalSize = resolution * resolution;
    set({
      elevationGrid: {
        data: new Float32Array(totalSize),
        completedRows: new Set(),
        resolution,
        totalBatches,
        completedBatches: 0
      }
    });
  },

  updateElevationBatch: (batch) => {
    set((state) => {
      if (!state.elevationGrid) return state;

      const grid = state.elevationGrid;
      const { startRow, endRow, data } = batch;
      
      for (let row = startRow; row < endRow; row++) {
        for (let col = 0; col < grid.resolution; col++) {
          const targetIndex = row * grid.resolution + col;
          const sourceIndex = (row - startRow) * grid.resolution + col;
          
          if (sourceIndex < data.length && targetIndex < grid.data.length) {
            grid.data[targetIndex] = data[sourceIndex];
          }
        }
        grid.completedRows.add(row);
      }

      return {
        elevationGrid: {
          ...grid,
          completedBatches: grid.completedBatches + 1
        }
      };
    });
  },

  clearElevationGrid: () => set({ elevationGrid: null }),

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
    elevationGrid: null,
    isDrawerOpen: false,
    cameraResetVersion: 0
  })
}));
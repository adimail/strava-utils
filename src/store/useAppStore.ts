import { create } from "zustand";
import * as THREE from "three";
import type { ParsedTrack } from "@/processors/gpx/parseGpx";
import type { ProjectionSystem } from "@/processors/projection/coordinateTransform";
import type { BoundingBox } from "@/processors/gpx/computeBoundingBox";

interface ElevationGrid {
  data: Float32Array;
  resolution: number;
  totalChunks: number;
  completedChunks: number;
}

interface MapGeometries {
  roads: THREE.BufferGeometry | null;
  water: THREE.BufferGeometry | null;
  landuse: THREE.BufferGeometry | null;
  buildings: THREE.BufferGeometry | null;
  pois: THREE.BufferGeometry | null;
}

interface MapLabel {
  text: string;
  position: { x: number; y: number; z: number };
  type: "road" | "place" | "poi";
}

interface LayerStyle {
  color: string;
  opacity: number;
}

interface AppState {
  isProcessing: boolean;
  track: ParsedTrack | null;
  bbox: BoundingBox | null;
  projection: ProjectionSystem | null;
  terrainGeometry: THREE.BufferGeometry | null;
  routeGeometry: THREE.BufferGeometry | null;
  mapGeometries: MapGeometries;
  mapLabels: MapLabel[];
  showMapLayers: {
    roads: boolean;
    water: boolean;
    landuse: boolean;
    buildings: boolean;
    pois: boolean;
  };
  layerStyles: {
    roads: LayerStyle;
    water: LayerStyle;
    landuse: LayerStyle;
    buildings: LayerStyle;
    pois: LayerStyle;
  };
  elevationGrid: ElevationGrid | null;
  isTerrainReady: boolean;
  minElevation: number;
  settings: {
    exaggeration: number;
    resolution: number;
    padding: number;
    baseHeight: number;
    verticalExaggeration: number;
    routeHeight: number;
    routeWidth: number;
  };
  isDrawerOpen: boolean;
  isCameraLocked: boolean;
  cameraResetVersion: number;
  hoveredPointIndex: number | null;
  clippingPlanes: THREE.Plane[] | null;
  setProcessing: (val: boolean) => void;
  loadGpx: (
    track: ParsedTrack,
    bbox: BoundingBox,
    proj: ProjectionSystem,
  ) => void;
  setGeometries: (
    terrain: THREE.BufferGeometry,
    route: THREE.BufferGeometry,
  ) => void;
  setMapGeometries: (geoms: Partial<MapGeometries>) => void;
  setMapLabels: (labels: MapLabel[]) => void;
  toggleMapLayer: (layer: keyof AppState["showMapLayers"]) => void;
  setLayerStyle: (
    layer: keyof AppState["layerStyles"],
    style: Partial<LayerStyle>,
  ) => void;
  updateSetting: <K extends keyof AppState["settings"]>(
    key: K,
    value: AppState["settings"][K],
  ) => void;
  initializeElevationGrid: (resolution: number, totalChunks: number) => void;
  updateElevationChunk: (indices: number[], elevations: Float32Array) => void;
  toggleDrawer: (isOpen?: boolean) => void;
  setCameraLocked: (isLocked: boolean) => void;
  triggerCameraReset: () => void;
  setHoveredPointIndex: (index: number | null) => void;
  reset: () => void;
}

export const useAppStore = create<AppState>((set) => ({
  isProcessing: false,
  track: null,
  bbox: null,
  projection: null,
  terrainGeometry: null,
  routeGeometry: null,
  elevationGrid: null,
  isTerrainReady: false,
  minElevation: Infinity,
  clippingPlanes: null,
  mapGeometries: {
    roads: null,
    water: null,
    landuse: null,
    buildings: null,
    pois: null,
  },
  mapLabels: [],
  showMapLayers: {
    roads: true,
    water: true,
    landuse: true,
    buildings: true,
    pois: true,
  },
  layerStyles: {
    roads: { color: "#ffffff", opacity: 0.8 },
    water: { color: "#0ea5e9", opacity: 0.8 },
    landuse: { color: "#2d5a27", opacity: 0.6 },
    buildings: { color: "#94a3b8", opacity: 0.9 },
    pois: { color: "#ffffff", opacity: 1.0 },
  },
  settings: {
    exaggeration: 50,
    resolution: 128,
    padding: 0.1,
    baseHeight: 20,
    verticalExaggeration: 1,
    routeHeight: 10,
    routeWidth: 15,
  },
  isDrawerOpen: false,
  isCameraLocked: false,
  cameraResetVersion: 0,
  hoveredPointIndex: null,
  setProcessing: (isProcessing) => set({ isProcessing }),
  loadGpx: (track, bbox, projection) => {
    const topLeft = projection.toCartesian({
      lat: bbox.maxLat,
      lon: bbox.minLon,
    });
    const bottomRight = projection.toCartesian({
      lat: bbox.minLat,
      lon: bbox.maxLon,
    });

    const minX = topLeft.x;
    const maxX = bottomRight.x;
    const minZ = -topLeft.y;
    const maxZ = -bottomRight.y;

    const planes = [
      new THREE.Plane(new THREE.Vector3(1, 0, 0), -minX),
      new THREE.Plane(new THREE.Vector3(-1, 0, 0), maxX),
      new THREE.Plane(new THREE.Vector3(0, 0, 1), -minZ),
      new THREE.Plane(new THREE.Vector3(0, 0, -1), maxZ),
    ];

    set({
      track,
      bbox,
      projection,
      terrainGeometry: null,
      routeGeometry: null,
      elevationGrid: null,
      isTerrainReady: false,
      minElevation: track.stats.minEle,
      hoveredPointIndex: null,
      clippingPlanes: planes,
      mapGeometries: {
        roads: null,
        water: null,
        landuse: null,
        buildings: null,
        pois: null,
      },
      mapLabels: [],
    });
  },
  setGeometries: (terrainGeometry, routeGeometry) =>
    set({ terrainGeometry, routeGeometry }),
  setMapGeometries: (geoms) =>
    set((state) => ({ mapGeometries: { ...state.mapGeometries, ...geoms } })),
  setMapLabels: (mapLabels) => set({ mapLabels }),
  toggleMapLayer: (layer) =>
    set((state) => ({
      showMapLayers: {
        ...state.showMapLayers,
        [layer]: !state.showMapLayers[layer],
      },
    })),
  setLayerStyle: (layer, style) =>
    set((state) => ({
      layerStyles: {
        ...state.layerStyles,
        [layer]: { ...state.layerStyles[layer], ...style },
      },
    })),
  updateSetting: (key, value) =>
    set((state) => ({ settings: { ...state.settings, [key]: value } })),
  initializeElevationGrid: (resolution, totalChunks) =>
    set((state) => ({
      isTerrainReady: false,
      elevationGrid: {
        data: new Float32Array(resolution * resolution).fill(
          state.minElevation,
        ),
        resolution,
        totalChunks,
        completedChunks: 0,
      },
    })),
  updateElevationChunk: (indices, elevations) =>
    set((state) => {
      if (!state.elevationGrid) return state;
      const grid = { ...state.elevationGrid };
      let newMin = state.minElevation;
      indices.forEach((globalIdx, localIdx) => {
        const val = elevations[localIdx];
        grid.data[globalIdx] = val;
        if (val < newMin && val !== 0) newMin = val;
      });
      grid.completedChunks += 1;
      return {
        elevationGrid: grid,
        minElevation: newMin,
        isTerrainReady: true,
      };
    }),
  toggleDrawer: (isOpen) =>
    set((state) => ({ isDrawerOpen: isOpen ?? !state.isDrawerOpen })),
  setCameraLocked: (isLocked) => set({ isCameraLocked: isLocked }),
  triggerCameraReset: () =>
    set((state) => ({ cameraResetVersion: state.cameraResetVersion + 1 })),
  setHoveredPointIndex: (hoveredPointIndex) => set({ hoveredPointIndex }),
  reset: () =>
    set({
      track: null,
      bbox: null,
      projection: null,
      terrainGeometry: null,
      routeGeometry: null,
      elevationGrid: null,
      isTerrainReady: false,
      isDrawerOpen: false,
      cameraResetVersion: 0,
      minElevation: Infinity,
      hoveredPointIndex: null,
      clippingPlanes: null,
      mapGeometries: {
        roads: null,
        water: null,
        landuse: null,
        buildings: null,
        pois: null,
      },
      mapLabels: [],
    }),
}));

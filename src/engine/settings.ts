import type { FeatureKey, Shape } from "./types";

export interface TextLabel {
  id: string;
  text: string;
  /** Position as a fraction of the model size, so labels survive resizing. */
  u: number;
  v: number;
  /** Letter size in mm. */
  size: number;
  rotation: number;
}

export type RouteColorMode = "solid" | "elevation" | "grade" | "speed" | "hr";

/** Every length is in millimetres of the finished print. */
export interface ModelSettings {
  // These reshape the mesh and are rebuilt in the worker.
  shape: Shape;
  margin: number;
  size: number;
  resolution: number;
  smoothing: number;
  routeWidth: number;
  pins: boolean;
  plate: boolean;
  plateTitle: string;
  plateSubtitle: string;
  labels: TextLabel[];
  // These are shader uniforms: free to change at any frame rate.
  base: number;
  verticalScale: number;
  routeHeight: number;
  layers: Record<FeatureKey, boolean>;
  buildingScale: number;
  // Looks.
  theme: string;
  /** Distance rings on the floor around the model. */
  rings: boolean;
  routeColor: string | null;
  routeColorMode: RouteColorMode;
  contours: boolean;
}

export const RESOLUTIONS = [
  { value: 128, label: "Draft" },
  { value: 256, label: "Standard" },
  { value: 384, label: "Fine" },
  { value: 512, label: "Ultra" },
];

export const DEFAULT_SETTINGS: ModelSettings = {
  shape: "square",
  margin: 0.12,
  size: 150,
  resolution: 256,
  smoothing: 0.15,
  routeWidth: 1.6,
  pins: true,
  plate: true,
  plateTitle: "",
  plateSubtitle: "",
  labels: [],
  base: 5,
  verticalScale: 2,
  routeHeight: 1,
  layers: { water: true, greenery: true, roads: false, buildings: true },
  buildingScale: 1.5,
  theme: "ink",
  rings: true,
  routeColor: null,
  routeColorMode: "solid",
  contours: false,
};

/** Fixed raise of each layer above the surface, in mm. */
export const RAISE: Record<FeatureKey, number> = { water: 0.4, greenery: 0.4, roads: 0.5, buildings: 1 };

/** Exaggeration that gives the relief a pleasing share of the model's size. */
export function autoVerticalScale(reliefMm: number, size: number): number {
  const s = (size * 0.15) / Math.max(reliefMm, 1e-6);
  return Math.round(Math.max(1, Math.min(8, s)) * 10) / 10;
}

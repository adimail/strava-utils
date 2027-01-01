import type { TextLabel } from "./settings";
import type { Dem, FeatureKey, LayerGeometry, Region, Series, Shape, Stats, Track } from "./types";

/** What the worker needs to build each stage. Kept flat so it is easy to diff. */
export interface TerrainSpec {
  shape: Shape;
  margin: number;
  size: number;
  resolution: number;
  smoothing: number;
}

export interface TerrainResult {
  region: Region;
  size: number;
  scale: number;
  widthMm: number;
  heightMm: number;
  floor: number;
  maxGround: number;
  layer: LayerGeometry;
  normal: Float32Array;
  /** Indices before this belong to the top surface, the rest to the walls. */
  topCount: number;
  dem: Dem;
  /** Track points as x, z in mm. */
  route: Float32Array;
  series: Series;
  stats: Stats;
}

export interface RouteResult {
  layer: LayerGeometry;
  src: Float32Array;
  reveal: Uint32Array;
  pins: LayerGeometry;
}

export interface FeaturesResult {
  layers: Record<FeatureKey, LayerGeometry>;
  peaks: { u: number; v: number; name: string; ele: number | null }[];
}

export interface TextSpec {
  plate: boolean;
  title: string;
  subtitle: string;
  labels: TextLabel[];
}

export interface TextResult {
  plate: LayerGeometry;
  plateText: LayerGeometry;
  labels: LayerGeometry;
}

export type SolidFormat = "stl" | "stl-parts" | "3mf" | "obj" | "ply" | "glb";
export type VectorFormat = "contours" | "route" | "profile" | "heightmap";

export interface EngineApi {
  parse(file: { bytes: Uint8Array; name: string }): { name: string; sport: string | null; track: Track; series: Series; stats: Stats };
  open(track: Track): void;
  terrain(spec: TerrainSpec): TerrainResult;
  route(spec: { width: number; pins: boolean }): RouteResult;
  features(spec: Record<string, never>): FeaturesResult;
  text(spec: TextSpec): TextResult;
  solids(spec: { format: SolidFormat; title: string; base: string; parts: import("./export/solids").Part[] }): Uint8Array;
  vector(spec: { format: VectorFormat; color: string }): Uint8Array;
}

export type Method = keyof EngineApi;
export type Args<M extends Method> = Parameters<EngineApi[M]>[0];
export type Result<M extends Method> = ReturnType<EngineApi[M]>;
export interface Request { id: number; method: Method; args: unknown }
export type Response =
  | { id: number; ok: true; result: unknown }
  | { id: number; ok: false; error: string }
  | { id: number; progress: number };

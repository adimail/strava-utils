/**
 * The engine is framework-free: no React, no three.js, no DOM. Everything in
 * here can run in a Web Worker and be unit-tested with plain `bun test`.
 *
 * Model space: millimetres of the finished print. +X east, +Y up, +Z south.
 */

/** Columnar storage so a 100k-point ride is a handful of typed arrays. */
export interface Track {
  lat: Float64Array;
  lon: Float64Array;
  /** Metres. NaN where the file had no elevation. */
  ele: Float32Array;
  /** Unix seconds. NaN where the file had no timestamps. */
  time: Float64Array;
  /** Beats per minute. NaN where missing. */
  hr: Float32Array;
  /** Start index of every segment; the first is always 0. */
  segments: number[];
}

export interface ParsedActivity {
  name: string;
  sport: string | null;
  track: Track;
}

export interface Stats {
  distance: number;
  gain: number;
  loss: number;
  minEle: number;
  maxEle: number;
  /** Seconds, or null when the file carries no usable time. */
  movingTime: number | null;
  elapsedTime: number | null;
  startTime: number | null;
  avgHr: number | null;
  maxHr: number | null;
}

/** Per-point series derived from a track; all have the same length. */
export interface Series {
  /** Cumulative distance in metres. */
  dist: Float64Array;
  /** Gap-filled, lightly smoothed elevation in metres. */
  ele: Float32Array;
  /** Percent. */
  grade: Float32Array;
  /** m/s, or null without time data. */
  speed: Float32Array | null;
}

export type Shape = "rectangle" | "square" | "circle" | "hexagon";

/** The window of the world being modelled, in local metres. */
export interface Region {
  lat0: number;
  lon0: number;
  /** Full extents in metres, before cropping to the shape. */
  width: number;
  height: number;
  shape: Shape;
}

/** Square-celled heightfield covering the region (row 0 is north). */
export interface Dem {
  data: Float32Array;
  cols: number;
  rows: number;
  width: number;
  height: number;
  min: number;
  max: number;
}

/**
 * Geometry in which height is kept separate from thickness, so that vertical
 * exaggeration is a shader uniform on screen and a one-line bake on export:
 *
 *   y = base + ground * verticalScale + offset * thickness
 */
export interface LayerGeometry {
  /** x, ground, z per vertex. Ground is mm above the model's lowest point at 1x. */
  position: Float32Array;
  /** Offset per vertex. `NaN` is not allowed. */
  offset: Float32Array;
  index: Uint32Array;
}

export type FeatureKey = "water" | "greenery" | "roads" | "buildings";
export const FEATURE_KEYS: FeatureKey[] = [
  "water",
  "greenery",
  "roads",
  "buildings",
];

export interface MapFeatures {
  /** Polygons are arrays of rings of flat x,y pairs in local metres. */
  water: Float32Array[][];
  greenery: Float32Array[][];
  buildings: { rings: Float32Array[]; height: number }[];
  /** `rank` 0 is a motorway, 3 is a footpath. */
  roads: { line: Float32Array; rank: number }[];
  waterways: { line: Float32Array; rank: number }[];
  peaks: { x: number; y: number; name: string; ele: number | null }[];
}

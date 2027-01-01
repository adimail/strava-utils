import type { FeatureKey, Series } from "./types";
import type { RouteColorMode } from "./settings";

export interface Theme {
  id: string;
  name: string;
  /** Low to high. */
  ramp: string[];
  /** Exposed on steep faces. */
  rock?: string;
  side: string;
  route: string;
  text: string;
  plate: string;
  layers: Record<FeatureKey, string>;
  background: [string, string];
  /** Whether the background is light, so overlaid text can adapt. */
  light: boolean;
}

export const THEMES: Theme[] = [
  {
    id: "ink", name: "Ink",
    ramp: ["#6a6a6a", "#8c8c8c", "#b0b0b0", "#d8d8d8", "#ffffff"],
    side: "#4c4c4c", route: "#ff9a5f", text: "#ffffff", plate: "#4c4c4c",
    layers: { water: "#262626", greenery: "#7d7d7d", roads: "#dedede", buildings: "#ffffff" },
    background: ["#151515", "#0a0a0a"], light: false,
  },
  {
    id: "paper", name: "Paper",
    ramp: ["#c9c9c6", "#dcdcd9", "#ededeb", "#ffffff"],
    side: "#bdbdb9", route: "#e8501f", text: "#1a1a1a", plate: "#d4d4d0",
    layers: { water: "#8f9796", greenery: "#b3b7ae", roads: "#6f6f6c", buildings: "#8a8a86" },
    background: ["#f1f1ee", "#e2e2de"], light: true,
  },
  {
    id: "ember", name: "Ember",
    ramp: ["#4a3f37", "#66523f", "#8c6c50", "#b48d68", "#e3c39a"],
    side: "#3a312b", route: "#ffa412", text: "#ffd58a", plate: "#3a312b",
    layers: { water: "#3d6a80", greenery: "#67613f", roads: "#e2d2bc", buildings: "#d6c4ab" },
    background: ["#29231f", "#121010"], light: false,
  },
  {
    id: "alpine", name: "Alpine",
    ramp: ["#4f7046", "#6d8750", "#94925f", "#938675", "#a9a39b", "#f4f6f8"],
    rock: "#7b7268", side: "#5f5247", route: "#ff4b2b", text: "#ffffff", plate: "#5f5247",
    layers: { water: "#3f8fbf", greenery: "#35583a", roads: "#f2ead9", buildings: "#d9cfc3" },
    background: ["#cfdde8", "#93aabd"], light: true,
  },
  {
    id: "porcelain", name: "Porcelain",
    ramp: ["#e6e3de", "#efedea", "#f8f7f5"],
    side: "#d8d4ce", route: "#e0482f", text: "#3a3733", plate: "#d8d4ce",
    layers: { water: "#b8cdd8", greenery: "#cfd8c8", roads: "#b9b3aa", buildings: "#ffffff" },
    background: ["#f4f2ef", "#d6d2cc"], light: true,
  },
  {
    id: "glacier", name: "Glacier",
    ramp: ["#16324a", "#2b5876", "#5b8fb0", "#a9cde0", "#f3fafe"],
    side: "#1a3a54", route: "#ff7a59", text: "#eaf6fd", plate: "#1a3a54",
    layers: { water: "#0c1f33", greenery: "#2d6a6a", roads: "#d2e7f2", buildings: "#c4dcea" },
    background: ["#1b3a54", "#0a1622"], light: false,
  },
  {
    id: "canyon", name: "Canyon",
    ramp: ["#6b2f22", "#9a4a2e", "#c66f42", "#dd9a62", "#efcb98"],
    rock: "#7a3626", side: "#4f2219", route: "#3fd0c9", text: "#fff1dc", plate: "#4f2219",
    layers: { water: "#2e7f8c", greenery: "#7b7a45", roads: "#f6dfbd", buildings: "#e8c7a0" },
    background: ["#f2d9bb", "#c99a78"], light: true,
  },
  {
    id: "midnight", name: "Midnight",
    ramp: ["#23283c", "#323a5a", "#4a5688", "#7c8bd0"],
    side: "#22273a", route: "#7cf5c4", text: "#dfe5ff", plate: "#22273a",
    layers: { water: "#1d5f93", greenery: "#2b5058", roads: "#98a5ea", buildings: "#8391d6" },
    background: ["#1a1e2e", "#07080d"], light: false,
  },
];

export const themeById = (id: string): Theme => THEMES.find((t) => t.id === id) ?? THEMES[0];

export type Rgb = [number, number, number];

export function hexToRgb(hex: string): Rgb {
  const n = parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

/** sRGB channel to linear light; three.js and glTF both want linear vertex colours. */
export const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

export function sampleRamp(stops: Rgb[], t: number): Rgb {
  const f = Math.max(0, Math.min(1, t)) * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(f)), a = f - i;
  const p = stops[i], q = stops[i + 1];
  return [p[0] + (q[0] - p[0]) * a, p[1] + (q[1] - p[1]) * a, p[2] + (q[2] - p[2]) * a];
}

/** sRGB colour per vertex for the terrain, from relative height and steepness. */
export function terrainColors(theme: Theme, position: Float32Array, normal: Float32Array, maxGround: number): Float32Array {
  const ramp = theme.ramp.map(hexToRgb);
  const rock = theme.rock ? hexToRgb(theme.rock) : null;
  const out = new Float32Array(position.length);
  for (let i = 0; i < position.length; i += 3) {
    let c = sampleRamp(ramp, position[i + 1] / (maxGround || 1));
    if (rock) {
      // ~30° starts to show rock, ~48° is bare.
      const s = Math.max(0, Math.min(1, (0.87 - normal[i + 1]) / 0.2));
      c = sampleRamp([c, rock], s * s * (3 - 2 * s));
    }
    out[i] = c[0];
    out[i + 1] = c[1];
    out[i + 2] = c[2];
  }
  return out;
}

const METRIC_RAMPS: Record<Exclude<RouteColorMode, "solid">, string[]> = {
  elevation: ["#3b82f6", "#22c55e", "#facc15", "#ef4444"],
  grade: ["#2563eb", "#38bdf8", "#f1f5f9", "#fb923c", "#dc2626"],
  speed: ["#dc2626", "#facc15", "#22c55e"],
  hr: ["#38bdf8", "#22c55e", "#facc15", "#ef4444"],
};

export const metricRamp = (mode: RouteColorMode) => (mode === "solid" ? null : METRIC_RAMPS[mode]);

/** The series behind a colour mode with a robust (2nd to 98th percentile) range. */
export function metricSeries(mode: RouteColorMode, series: Series, hr: Float32Array) {
  const values = mode === "elevation" ? series.ele : mode === "grade" ? series.grade
    : mode === "speed" ? series.speed : mode === "hr" ? hr : null;
  if (!values) return null;
  const sorted = Float32Array.from(values).filter((v) => !Number.isNaN(v)).sort();
  if (!sorted.length) return null;
  let lo = sorted[Math.floor(sorted.length * 0.02)], hi = sorted[Math.ceil((sorted.length - 1) * 0.98)];
  if (mode === "grade") {
    hi = Math.max(5, Math.abs(lo), Math.abs(hi));
    lo = -hi;
  }
  return { values, lo, hi: hi > lo ? hi : lo + 1 };
}

/** sRGB colour for every ribbon vertex (four per cross-section). */
export function routeColors(
  mode: RouteColorMode, solid: string, series: Series, hr: Float32Array, src: Float32Array, trackIndex: Uint32Array | null,
): Float32Array {
  const out = new Float32Array(src.length * 12);
  const metric = metricSeries(mode, series, hr);
  const ramp = metricRamp(mode)?.map(hexToRgb);
  const flat = hexToRgb(solid);
  for (let i = 0; i < src.length; i++) {
    let c = flat;
    if (metric && ramp) {
      const k = Math.round(src[i]);
      const v = metric.values[trackIndex ? trackIndex[k] : k];
      if (!Number.isNaN(v)) c = sampleRamp(ramp, (v - metric.lo) / (metric.hi - metric.lo));
    }
    for (let j = 0; j < 4; j++) out.set(c, i * 12 + j * 3);
  }
  return out;
}

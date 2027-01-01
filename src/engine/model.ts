import { clampSea, resampleDem, sampleDem, smoothDem } from "./dem";
import { ringArea } from "./features";
import { clipLine, clipRing, forward, projection, shapeOutline } from "./geo";
import {
  addDisc, addPrism, addRibbon, Builder, buildGrid, coverageSolid, type Grid, type Ground, SINK, terrainSolid, TO_FLOOR,
} from "./mesh";
import type { TextLabel } from "./settings";
import { addText, type Font, measureText } from "./text";
import type { Dem, LayerGeometry, MapFeatures, Region, Shape, Track } from "./types";

/** The terrain everything else is draped on. */
export interface Surface {
  region: Region;
  size: number;
  /** Millimetres per metre. */
  scale: number;
  widthMm: number;
  heightMm: number;
  grid: Grid;
  ground: Float32Array;
  /** Metres at ground = 0. */
  floor: number;
  maxGround: number;
  dem: Dem;
  cell: number;
}

export interface SurfaceOptions {
  size: number;
  resolution: number;
  smoothing: number;
  lowestRoutePoint: number;
}

export function buildSurface(region: Region, raw: Dem, o: SurfaceOptions): Surface {
  const scale = o.size / Math.max(region.width, region.height);
  const widthMm = region.width * scale, heightMm = region.height * scale;
  const grid = buildGrid(region.shape, widthMm, heightMm, o.resolution);
  let dem = resampleDem(clampSea(raw, o.lowestRoutePoint), grid.cols, grid.rows);
  dem = smoothDem(dem, o.smoothing * 0.03 * o.resolution);
  const n = grid.xz.length / 2;
  const ground = new Float32Array(n);
  let floor = Infinity, top = -Infinity;
  for (let i = 0; i < n; i++) {
    const h = sampleDem(dem, grid.xz[i * 2] / scale, -grid.xz[i * 2 + 1] / scale);
    ground[i] = h;
    if (h < floor) floor = h;
    if (h > top) top = h;
  }
  for (let i = 0; i < n; i++) ground[i] = (ground[i] - floor) * scale;
  return {
    region, size: o.size, scale, widthMm, heightMm, grid, ground, floor,
    maxGround: (top - floor) * scale, dem, cell: o.size / o.resolution,
  };
}

export type GroundSource = Pick<Surface, "dem" | "scale" | "floor">;

export const groundSampler = (s: GroundSource): Ground => (x, z) =>
  Math.max(0, (sampleDem(s.dem, x / s.scale, -z / s.scale) - s.floor) * s.scale);

export const buildTerrain = (s: Surface) => terrainSolid(s.grid, s.ground);

/** Smooth vertex normals at 1x vertical scale. */
export function computeNormals(position: Float32Array, index: Uint32Array, count = index.length): Float32Array {
  const n = new Float32Array(position.length);
  for (let i = 0; i < count; i += 3) {
    const a = index[i] * 3, b = index[i + 1] * 3, c = index[i + 2] * 3;
    const ux = position[b] - position[a], uy = position[b + 1] - position[a + 1], uz = position[b + 2] - position[a + 2];
    const vx = position[c] - position[a], vy = position[c + 1] - position[a + 1], vz = position[c + 2] - position[a + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    for (const k of [a, b, c]) {
      n[k] += x;
      n[k + 1] += y;
      n[k + 2] += z;
    }
  }
  for (let i = 0; i < n.length; i += 3) {
    const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1;
    n[i] /= l;
    n[i + 1] /= l;
    n[i + 2] /= l;
  }
  return n;
}

/** Track points as flat x, z in mm. */
export function trackToModel(track: Pick<Track, "lat" | "lon">, region: Region, scale: number): Float32Array {
  const p = projection(region.lat0, region.lon0);
  const out = new Float32Array(track.lat.length * 2);
  for (let i = 0; i < track.lat.length; i++) {
    const [x, y] = forward(p, track.lat[i], track.lon[i]);
    out[i * 2] = x * scale;
    out[i * 2 + 1] = -y * scale;
  }
  return out;
}

export interface RouteMesh {
  layer: LayerGeometry;
  /** Track index behind each cross-section (four vertices each). */
  src: Float32Array;
  /** Index count after each cross-section, for progressive drawing. */
  reveal: Uint32Array;
}

export function buildRoute(s: Surface, track: Track, width: number): RouteMesh {
  const xz = trackToModel(track, s.region, s.scale);
  const ground = groundSampler(s);
  const b = new Builder();
  const src: number[] = [], reveal: number[] = [];
  for (let k = 0; k < track.segments.length; k++) {
    const a = track.segments[k], e = track.segments[k + 1] ?? track.lat.length;
    const before = b.indexCount;
    const rings = addRibbon(b, softened(xz.subarray(a * 2, e * 2), width * 0.4), width, ground, s.cell, 1, true);
    rings.forEach((r, i) => {
      src.push(a + r);
      reveal.push(Math.min(b.indexCount, before + 6 + i * 24));
    });
  }
  return { layer: b.build(), src: Float32Array.from(src), reveal: Uint32Array.from(reveal) };
}

/** Light smoothing over a few tenths of a millimetre hides GPS jitter. */
function softened(line: Float32Array, radius: number): Float32Array {
  const n = line.length / 2;
  const out = Float32Array.from(line);
  for (let i = 1; i < n - 1; i++) {
    let sx = line[i * 2], sz = line[i * 2 + 1], w = 1;
    for (let j = 1; j < 40 && i - j >= 0 && i + j < n; j++) {
      const ax = line[(i - j) * 2], az = line[(i - j) * 2 + 1];
      const bx = line[(i + j) * 2], bz = line[(i + j) * 2 + 1];
      const da = Math.hypot(ax - line[i * 2], az - line[i * 2 + 1]);
      const db = Math.hypot(bx - line[i * 2], bz - line[i * 2 + 1]);
      if (da > radius || db > radius) break;
      sx += ax + bx;
      sz += az + bz;
      w += 2;
    }
    out[i * 2] = sx / w;
    out[i * 2 + 1] = sz / w;
  }
  return out;
}

export function buildPins(s: Surface, track: Track, routeWidth: number): LayerGeometry {
  const xz = trackToModel(track, s.region, s.scale);
  const g = groundSampler(s), b = new Builder(), r = routeWidth * 1.35, e = xz.length - 2;
  addDisc(b, xz[0], xz[1], r, g, 1);
  // A loop that ends where it started only needs one pin.
  if (Math.hypot(xz[e] - xz[0], xz[e + 1] - xz[1]) > r * 2) addDisc(b, xz[e], xz[e + 1], r, g, 1);
  return b.build();
}

const scaledOutline = (shape: Shape, w: number, h: number): [number, number][] =>
  shapeOutline(shape).map(([x, y]) => [(x * w) / 2, (y * h) / 2]);

/** Roads get thinned out on large areas, or they would bury the terrain. */
export function maxRoadRank(region: Region): number {
  const km = Math.max(region.width, region.height) / 1000;
  return km < 7 ? 3 : km < 18 ? 2 : km < 80 ? 1 : 0;
}

export function buildRoads(s: Surface, f: MapFeatures): LayerGeometry {
  const b = new Builder(), g = groundSampler(s);
  const clip = scaledOutline(s.region.shape, s.region.width * 0.998, s.region.height * 0.998);
  const limit = maxRoadRank(s.region), widths = [1.1, 0.85, 0.65, 0.5];
  for (const road of f.roads) {
    if (road.rank > limit) continue;
    for (const part of clipLine(road.line, clip)) addRibbon(b, toMm(part, s.scale), widths[road.rank], g, s.cell);
  }
  return b.build();
}

const toMm = (r: ArrayLike<number>, scale: number) => {
  const out = new Float32Array(r.length);
  for (let i = 0; i < r.length; i += 2) {
    out[i] = r[i] * scale;
    out[i + 1] = -r[i + 1] * scale;
  }
  return out;
};

const MAX_BUILDINGS = 12000;

export function buildBuildings(s: Surface, f: MapFeatures): LayerGeometry {
  const clip = scaledOutline(s.region.shape, s.region.width * 0.998, s.region.height * 0.998);
  const g = groundSampler(s), b = new Builder();
  const minArea = 0.06 / s.scale ** 2;
  const ranked = f.buildings
    .map((x) => ({ x, area: Math.abs(ringArea(x.rings[0])) }))
    .filter((x) => x.area >= minArea)
    .sort((p, q) => q.area - p.area)
    .slice(0, MAX_BUILDINGS);
  for (const { x } of ranked) {
    const rings = x.rings.map((r) => toMm(clipRing(r, clip), s.scale)).filter((r) => r.length >= 6);
    if (!rings.length) continue;
    let hi = 0, lo = Infinity;
    for (let i = 0; i < rings[0].length; i += 2) {
      const h = g(rings[0][i], rings[0][i + 1]);
      hi = Math.max(hi, h);
      lo = Math.min(lo, h);
    }
    addPrism(b, rings, { ground: hi, offset: Math.max(0.25, x.height * s.scale) }, { ground: lo, offset: -SINK });
  }
  return b.build();
}

/** Coverage in [0, 1] at every grid vertex. */
export type Rasterizer = (s: Surface, polygons: Float32Array[][], lines: { line: Float32Array; width: number }[]) => Float32Array;

export function buildWater(s: Surface, f: MapFeatures, raster: Rasterizer): { layer: LayerGeometry; coverage: Float32Array } {
  // Thinner than about two cells and a stream would break into puddles.
  const min = s.cell * 2;
  const km = Math.max(s.region.width, s.region.height) / 1000;
  const coverage = raster(s, f.water, f.waterways
    .filter((w) => w.rank === 0 || (w.rank === 1 && km < 40) || km < 12)
    .map((w) => ({ line: w.line, width: Math.max(min, [1.2, 0.9, 0.7][w.rank]) })));
  return { layer: coverageSolid(s.grid, s.ground, coverage), coverage };
}

export function buildGreenery(s: Surface, f: MapFeatures, raster: Rasterizer, water: Float32Array | null): LayerGeometry {
  const coverage = raster(s, f.greenery, []);
  if (water) for (let i = 0; i < coverage.length; i++) coverage[i] = Math.min(coverage[i], 1 - water[i] - 1e-3);
  return coverageSolid(s.grid, s.ground, coverage);
}

export interface PlateSize {
  width: number;
  depth: number;
  /** z of the model's front edge and of the plate's front edge. */
  front: number;
  outer: number;
}

export function plateSize(shape: Shape, widthMm: number, heightMm: number): PlateSize {
  const size = Math.max(widthMm, heightMm);
  const depth = size * 0.13;
  const h = heightMm / 2;
  if (shape === "hexagon") {
    const front = (h * Math.sqrt(3)) / 2;
    return { width: widthMm / 2, depth, front, outer: front + depth };
  }
  if (shape === "circle") {
    // Tuck the plate under the arc so its top edge meets the curve.
    const width = widthMm * 0.62;
    return { width, depth, front: h, outer: h + depth * 0.95 };
  }
  return { width: widthMm, depth, front: h, outer: h + depth };
}

export function buildPlate(s: Surface, font: Font, title: string, subtitle: string): { plate: LayerGeometry; text: LayerGeometry } {
  const p = plateSize(s.region.shape, s.widthMm, s.heightMm);
  const plate = new Builder(), text = new Builder();
  const w = p.width / 2;
  // Circle: reach back to where the chord meets the arc; others just overlap.
  const back = s.region.shape === "circle" ? Math.sqrt((s.widthMm / 2) ** 2 - w * w) * 0.97 : p.front - s.size * 0.02;
  addPrism(plate, [[-w, back, w, back, w, p.outer, -w, p.outer]], { ground: 0, offset: -0.4 }, { ground: 0, offset: TO_FLOOR });
  const room = p.outer - p.front, flat = () => 0;
  const fit = (t: string, max: number) => Math.min(max, (p.width * 0.9) / Math.max(measureText(font, t, 1), 0.01));
  const both = title && subtitle;
  const big = fit(title, room * (both ? 0.4 : 0.55));
  if (title) addText(text, font, title, { x: 0, z: p.front + room * (both ? 0.38 : 0.52), size: big, ground: flat });
  // The second line always stays clearly below the title in rank.
  if (subtitle)
    addText(text, font, subtitle, { x: 0, z: p.front + room * (both ? 0.8 : 0.52), size: fit(subtitle, Math.min(room * 0.23, title ? big * 0.62 : room)), ground: flat });
  return { plate: plate.build(), text: text.build() };
}

export function buildLabels(s: Surface, font: Font, labels: TextLabel[]): LayerGeometry {
  const b = new Builder(), ground = groundSampler(s);
  const edge = scaledOutline(s.region.shape, s.widthMm * 0.985, s.heightMm * 0.985);
  for (const l of labels) {
    const [x, z] = keepInside(edge, l, s.size, measureText(font, l.text, l.size) / 2);
    addText(b, font, l.text, { x, z, size: l.size, rotation: l.rotation, ground });
  }
  return b.build();
}

/** Slide a label towards the middle until its whole footprint is on the model. */
function keepInside(edge: [number, number][], l: TextLabel, size: number, half: number): [number, number] {
  const a = (l.rotation * Math.PI) / 180, cos = Math.cos(a), sin = Math.sin(a), h = l.size * 0.45;
  const fits = (x: number, z: number) =>
    [[-half, -h], [half, -h], [half, h], [-half, h]].every(([px, py]) => insideRing(edge, x + px * cos - py * sin, z - (px * sin + py * cos)));
  const x = l.u * size, z = l.v * size;
  // Prefer the smallest shift: sideways first, then straight to the centre.
  for (let k = 1; k >= 0; k -= 0.04) if (fits(x * k, z)) return [x * k, z];
  for (let k = 1; k >= 0; k -= 0.04) if (fits(x * k, z * k)) return [x * k, z * k];
  return [x, z];
}

function insideRing(r: [number, number][], x: number, z: number): boolean {
  let inside = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, zi] = r[i], [xj, zj] = r[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

import { VectorTile } from "@mapbox/vector-tile";
import { PbfReader } from "pbf";
import { clipLine, clipRing, fromTile, projection, toTile, type Projection } from "./geo";
import type { MapFeatures, Region } from "./types";

const MAX_TILES = 36;
const GREEN_GRASS = new Set(["park", "garden", "golf_course", "recreation_ground", "village_green"]);
const ROAD_RANK: Record<string, number> = {
  motorway: 0, trunk: 0, primary: 1, secondary: 1, tertiary: 2, minor: 2, residential: 2,
  unclassified: 2, track: 3, path: 3, footway: 3, service: 3,
};

export type VectorFetcher = (z: number, x: number, y: number) => Promise<Uint8Array | null>;

const emptyFeatures = (): MapFeatures => ({
  water: [], greenery: [], buildings: [], roads: [], waterways: [], peaks: [],
});

function tileRange(p: Projection, r: Region, z: number) {
  const [x0, y0] = toTile(p, -r.width / 2, r.height / 2, z);
  const [x1, y1] = toTile(p, r.width / 2, -r.height / 2, z);
  return { x0: Math.floor(x0), x1: Math.floor(x1), y0: Math.floor(y0), y1: Math.floor(y1) };
}

/** Deepest zoom whose tiles covering the region stay within budget. */
export function featureZoom(region: Region): number {
  const p = projection(region.lat0, region.lon0);
  for (let z = 14; z > 4; z--) {
    const t = tileRange(p, region, z);
    if ((t.x1 - t.x0 + 1) * (t.y1 - t.y0 + 1) <= MAX_TILES) return z;
  }
  return 4;
}

export async function loadFeatures(
  region: Region,
  fetchTile: VectorFetcher,
  onProgress?: (fraction: number) => void,
): Promise<MapFeatures> {
  const p = projection(region.lat0, region.lon0);
  const z = featureZoom(region);
  const { x0, x1, y0, y1 } = tileRange(p, region, z);
  const n = 2 ** z;
  const jobs: [number, number][] = [];
  for (let x = x0; x <= x1; x++) for (let y = Math.max(0, y0); y <= Math.min(n - 1, y1); y++) jobs.push([x, y]);
  const out = emptyFeatures();
  let done = 0, ok = 0;
  await Promise.all(jobs.map(async ([x, y]) => {
    const bytes = await fetchTile(z, ((x % n) + n) % n, y);
    if (bytes) {
      ok++;
      if (bytes.length) readTile(bytes, p, z, x, y, out);
    }
    onProgress?.(++done / jobs.length);
  }));
  if (!ok) throw new Error("Map data could not be loaded.");
  return out;
}

/** Understands the OpenMapTiles schema and this repo's own Tegola layers. */
export function readTile(bytes: Uint8Array, p: Projection, z: number, x: number, y: number, out: MapFeatures) {
  const tile = new VectorTile(new PbfReader(bytes));
  const [ax, ay] = fromTile(p, x, y, z);
  const [bx, by] = fromTile(p, x + 1, y + 1, z);
  const box: [number, number][] = [[ax, ay], [bx, ay], [bx, by], [ax, by]];

  const each = (name: string, fn: (props: Record<string, any>, rings: Float32Array[], type: number) => void) => {
    const layer = tile.layers[name];
    if (!layer) return;
    for (let i = 0; i < layer.length; i++) {
      const f = layer.feature(i);
      const rings = f.loadGeometry().map((ring) => {
        const r = new Float32Array(ring.length * 2);
        ring.forEach((pt, j) => {
          r[j * 2] = ax + ((bx - ax) * pt.x) / f.extent;
          r[j * 2 + 1] = ay + ((by - ay) * pt.y) / f.extent;
        });
        return r;
      });
      fn(f.properties, rings, f.type);
    }
  };
  // Tiles overlap by a small buffer; clip so neighbours do not double up.
  const polygon = (rings: Float32Array[]) =>
    rings.map((r) => Float32Array.from(clipRing(r, box))).filter((r) => r.length >= 6);

  each("water", (q, rings, t) => {
    if (t === 3 && q.brunnel !== "tunnel" && q.class !== "swimming_pool") out.water.push(polygon(rings));
  });
  each("waterway", (q, rings, t) => {
    if (t !== 2 || q.brunnel === "tunnel") return;
    const rank = q.class === "river" ? 0 : q.class === "canal" ? 1 : 2;
    for (const line of rings) out.waterways.push({ line, rank });
  });
  const green = (q: Record<string, any>, rings: Float32Array[], t: number) => {
    const c = q.class ?? q.landuse ?? q.natural ?? q.leisure;
    if (t === 3 && (c === "wood" || c === "forest" || GREEN_GRASS.has(q.subclass ?? q.leisure)))
      out.greenery.push(polygon(rings));
  };
  each("landcover", green);
  each("landuse", green);

  const building = (q: Record<string, any>, rings: Float32Array[], t: number) => {
    if (t !== 3 || q.hide_3d) return;
    const height = Math.max(3, Number(q.render_height) || 8);
    for (const poly of groupRings(polygon(rings))) out.buildings.push({ rings: poly, height });
  };
  each("building", building);
  each("buildings", building);

  each("transportation", (q, rings, t) => {
    const rank = ROAD_RANK[q.class ?? q.highway];
    if (t !== 2 || rank === undefined || q.brunnel === "tunnel") return;
    for (const r of rings) for (const l of clipLine(r, box)) out.roads.push({ line: Float32Array.from(l), rank });
  });
  each("mountain_peak", (q, rings) => {
    const [px, py] = rings[0];
    const name = q["name:latin"] ?? q.name_en ?? q.name;
    if (name && px >= ax && px < bx && py <= ay && py > by)
      out.peaks.push({ x: px, y: py, name: String(name), ele: Number(q.ele) || null });
  });
}

export function ringArea(r: ArrayLike<number>): number {
  let a = 0;
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) a += r[j] * r[i + 1] - r[i] * r[j + 1];
  return a / 2;
}

/** Vector tiles flatten multipolygons: an opposite winding marks a hole. */
export function groupRings<T extends ArrayLike<number>>(rings: T[]): T[][] {
  const out: T[][] = [];
  let sign = 0;
  for (const r of rings) {
    const a = ringArea(r);
    if (a === 0) continue;
    if (!sign) sign = Math.sign(a);
    if (Math.sign(a) === sign || !out.length) out.push([r]);
    else out[out.length - 1].push(r);
  }
  return out;
}

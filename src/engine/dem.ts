import { projection, toTile } from "./geo";
import type { Dem, Region } from "./types";

/** Longest side of the raw elevation raster, in samples. */
const RASTER = 720;
const TILE = 256;
const MAX_ZOOM = 14;

export type TileFetcher = (z: number, x: number, y: number) => Promise<Float32Array | null>;

/** Terrarium encoding: metres = R * 256 + G + B / 256 - 32768. */
export function decodeTerrarium(rgba: Uint8ClampedArray | Uint8Array): Float32Array {
  const out = new Float32Array(rgba.length / 4);
  for (let i = 0, j = 0; i < out.length; i++, j += 4)
    out[i] = rgba[j] * 256 + rgba[j + 1] + rgba[j + 2] / 256 - 32768;
  return out;
}

export function demZoom(region: Region): number {
  const cell = Math.max(region.width, region.height) / RASTER;
  const mpp0 = 156543.034 * Math.cos((region.lat0 * Math.PI) / 180);
  return Math.max(1, Math.min(MAX_ZOOM, Math.ceil(Math.log2(mpp0 / (cell * 1.5)))));
}

export async function loadDem(
  region: Region,
  fetchTile: TileFetcher,
  onProgress?: (fraction: number) => void,
): Promise<Dem> {
  const p = projection(region.lat0, region.lon0);
  const z = demZoom(region);
  const n = 2 ** z;
  const hw = region.width / 2, hh = region.height / 2;
  const [x0, y0] = toTile(p, -hw, hh, z);
  const [x1, y1] = toTile(p, hw, -hh, z);

  // Half-pixel shift: a tile's first sample sits at the centre of its pixel.
  const half = 0.5 / TILE;
  const tx0 = Math.floor(x0 - half), tx1 = Math.floor(x1 + half);
  const ty0 = Math.floor(y0 - half), ty1 = Math.floor(y1 + half);
  const tw = tx1 - tx0 + 1, th = ty1 - ty0 + 1;
  const tiles: (Float32Array | null)[] = new Array(tw * th).fill(null);
  let done = 0, got = 0;
  await Promise.all(tiles.map(async (_, i) => {
    const tx = tx0 + (i % tw), ty = ty0 + Math.floor(i / tw);
    if (ty >= 0 && ty < n) tiles[i] = await fetchTile(z, ((tx % n) + n) % n, ty);
    if (tiles[i]) got++;
    onProgress?.(++done / tiles.length);
  }));
  if (!got) throw new Error("Elevation data could not be loaded. Check your connection and try again.");

  const px = (ix: number, iy: number): number => {
    const cx = Math.max(0, Math.min(tw * TILE - 1, ix));
    const cy = Math.max(0, Math.min(th * TILE - 1, iy));
    const t = tiles[Math.floor(cy / TILE) * tw + Math.floor(cx / TILE)];
    return t ? t[(cy % TILE) * TILE + (cx % TILE)] : 0;
  };

  const longest = Math.max(region.width, region.height);
  const cols = Math.max(2, Math.round((region.width / longest) * RASTER));
  const rows = Math.max(2, Math.round((region.height / longest) * RASTER));
  const data = new Float32Array(cols * rows);
  let min = Infinity, max = -Infinity;
  for (let r = 0; r < rows; r++) {
    const fy = (y0 + ((y1 - y0) * r) / (rows - 1) - ty0) * TILE - 0.5;
    const iy = Math.floor(fy), ay = fy - iy;
    for (let c = 0; c < cols; c++) {
      const fx = (x0 + ((x1 - x0) * c) / (cols - 1) - tx0) * TILE - 0.5;
      const ix = Math.floor(fx), ax = fx - ix;
      const v =
        (px(ix, iy) * (1 - ax) + px(ix + 1, iy) * ax) * (1 - ay) +
        (px(ix, iy + 1) * (1 - ax) + px(ix + 1, iy + 1) * ax) * ay;
      data[r * cols + c] = v;
      if (v < min) min = v;
      if (v > max) max = v;
    }
  }
  return { data, cols, rows, width: region.width, height: region.height, min, max };
}

/** Bilinear sample at local metres (x east, y north), clamped to the edges. */
export function sampleDem(d: Dem, x: number, y: number): number {
  const fx = Math.max(0, Math.min(d.cols - 1, (x / d.width + 0.5) * (d.cols - 1)));
  const fy = Math.max(0, Math.min(d.rows - 1, (0.5 - y / d.height) * (d.rows - 1)));
  const ix = Math.min(d.cols - 2, Math.floor(fx)), iy = Math.min(d.rows - 2, Math.floor(fy));
  const ax = fx - ix, ay = fy - iy;
  const i = iy * d.cols + ix;
  return (
    (d.data[i] * (1 - ax) + d.data[i + 1] * ax) * (1 - ay) +
    (d.data[i + d.cols] * (1 - ax) + d.data[i + d.cols + 1] * ax) * ay
  );
}

function rescale(d: Dem, data: Float32Array, cols: number, rows: number): Dem {
  let min = Infinity, max = -Infinity;
  for (const v of data) {
    if (v < min) min = v;
    if (v > max) max = v;
  }
  return { data, cols, rows, width: d.width, height: d.height, min, max };
}

/** Resample to the mesh's own resolution so that draped parts sit exactly on it. */
export function resampleDem(d: Dem, cols: number, rows: number): Dem {
  const out = new Float32Array(cols * rows);
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++)
      out[r * cols + c] = sampleDem(d, (c / (cols - 1) - 0.5) * d.width, (0.5 - r / (rows - 1)) * d.height);
  return rescale(d, out, cols, rows);
}

/** Three box passes approximate a Gaussian; `sigma` is in samples. */
export function smoothDem(d: Dem, sigma: number): Dem {
  const r = Math.round(sigma);
  if (r < 1) return d;
  let src: Float32Array = d.data, dst: Float32Array = new Float32Array(src.length);
  const pass = (len: number, count: number, step: number, stride: number) => {
    for (let k = 0; k < count; k++) {
      const o = k * stride;
      const at = (i: number) => src[o + Math.max(0, Math.min(len - 1, i)) * step];
      let sum = 0;
      for (let i = -r; i <= r; i++) sum += at(i);
      for (let i = 0; i < len; i++) {
        dst[o + i * step] = sum / (2 * r + 1);
        sum += at(i + r + 1) - at(i - r);
      }
    }
    const used = src;
    src = dst;
    dst = used === d.data ? new Float32Array(used.length) : used;
  };
  for (let i = 0; i < 3; i++) {
    pass(d.cols, d.rows, 1, d.cols);
    pass(d.rows, d.cols, d.cols, 1);
  }
  return rescale(d, src, d.cols, d.rows);
}

/** Flatten the sea floor: bathymetry makes coastal models look absurd. */
export function clampSea(d: Dem, lowestRoutePoint: number): Dem {
  const floor = Math.min(0, lowestRoutePoint - 5);
  return d.min >= floor ? d : rescale(d, d.data.map((v) => Math.max(v, floor)), d.cols, d.rows);
}

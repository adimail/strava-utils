import type { Region, Shape } from "./types";

const R = 6378137;
const RAD = Math.PI / 180;

/**
 * Local metres around an origin using Web Mercator scaled by cos(lat).
 * It is conformal (shapes stay true) and linear in tile space, which makes
 * sampling elevation and vector tiles trivial.
 */
export interface Projection {
  lat0: number;
  lon0: number;
  k: number;
  my0: number;
}

const mercY = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * RAD) / 2));

export function projection(lat0: number, lon0: number): Projection {
  return { lat0, lon0, k: Math.cos(lat0 * RAD) * R, my0: mercY(lat0) };
}

export function wrapLon(d: number): number {
  return d > 180 ? d - 360 : d < -180 ? d + 360 : d;
}

/** Returns local [east, north] in metres. */
export function forward(p: Projection, lat: number, lon: number): [number, number] {
  return [wrapLon(lon - p.lon0) * RAD * p.k, (mercY(lat) - p.my0) * p.k];
}

export function inverse(p: Projection, x: number, y: number): [number, number] {
  const lat = (2 * Math.atan(Math.exp(y / p.k + p.my0)) - Math.PI / 2) / RAD;
  return [lat, p.lon0 + x / p.k / RAD];
}

/** Fractional tile coordinates at zoom z for a local point. */
export function toTile(p: Projection, x: number, y: number, z: number): [number, number] {
  const n = 2 ** z;
  const lonRad = p.lon0 * RAD + x / p.k;
  return [((lonRad / Math.PI + 1) / 2) * n, ((1 - (y / p.k + p.my0) / Math.PI) / 2) * n];
}

export function fromTile(p: Projection, tx: number, ty: number, z: number): [number, number] {
  const n = 2 ** z;
  const lonRad = ((tx / n) * 2 - 1) * Math.PI;
  const my = (1 - (ty / n) * 2) * Math.PI;
  return [(lonRad - p.lon0 * RAD) * p.k, (my - p.my0) * p.k];
}

export function haversine(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const a =
    Math.sin(((lat2 - lat1) * RAD) / 2) ** 2 +
    Math.cos(lat1 * RAD) * Math.cos(lat2 * RAD) * Math.sin(((lon2 - lon1) * RAD) / 2) ** 2;
  return 2 * 6371008.8 * Math.asin(Math.min(1, Math.sqrt(a)));
}

/**
 * Corner points of a shape on the unit square [-1, 1]², clockwise from the
 * north-west when seen from above (y is north). Every shape is convex.
 */
export function shapeOutline(shape: Shape): [number, number][] {
  if (shape === "circle")
    return Array.from({ length: 128 }, (_, i) => {
      const a = (3 * Math.PI) / 4 - (i / 128) * 2 * Math.PI;
      return [Math.cos(a), Math.sin(a)];
    });
  if (shape === "hexagon") {
    // Flat edges face north and south so there is a front face for a nameplate.
    const h = Math.sqrt(3) / 2;
    return [[-0.5, h], [0.5, h], [1, 0], [0.5, -h], [-0.5, -h], [-1, 0]];
  }
  return [[-1, 1], [1, 1], [1, -1], [-1, -1]];
}

/** Smallest region of the given shape that contains every point, plus margin. */
export function fitRegion(
  lat: ArrayLike<number>,
  lon: ArrayLike<number>,
  shape: Shape,
  margin: number,
): Region {
  let latMin = Infinity, latMax = -Infinity, lonMin = Infinity, lonMax = -Infinity;
  const ref = lon[0];
  for (let i = 0; i < lat.length; i++) {
    const o = ref + wrapLon(lon[i] - ref);
    if (lat[i] < latMin) latMin = lat[i];
    if (lat[i] > latMax) latMax = lat[i];
    if (o < lonMin) lonMin = o;
    if (o > lonMax) lonMax = o;
  }
  const lat0 = (latMin + latMax) / 2;
  const lon0 = (lonMin + lonMax) / 2;
  const p = projection(lat0, lon0);
  let hx = 0, hy = 0, r = 0, hex = 0;
  const s3 = Math.sqrt(3);
  for (let i = 0; i < lat.length; i++) {
    const [x, y] = forward(p, lat[i], lon[i]);
    const ax = Math.abs(x), ay = Math.abs(y);
    hx = Math.max(hx, ax);
    hy = Math.max(hy, ay);
    r = Math.max(r, Math.hypot(x, y));
    // Circumradius of the flat-topped hexagon touching this point.
    hex = Math.max(hex, (2 * ay) / s3, ax + ay / s3);
  }
  // A tiny or perfectly straight route still deserves a landscape around it.
  const MIN_HALF = 150;
  const pad = 1 + margin * 2;
  if (shape === "rectangle") {
    const longest = Math.max(hx, hy, MIN_HALF);
    const grow = longest * margin * 2;
    // Keep very thin routes printable by limiting the aspect ratio to 2.5:1.
    hx = Math.max(hx + grow, (longest + grow) / 2.5);
    hy = Math.max(hy + grow, (longest + grow) / 2.5);
  } else {
    const half = Math.max(shape === "circle" ? r : shape === "hexagon" ? hex : Math.max(hx, hy), MIN_HALF) * pad;
    hx = hy = half;
  }
  return { lat0, lon0, width: hx * 2, height: hy * 2, shape };
}

/** Clip a ring (flat x,y pairs, unclosed) to a convex clockwise polygon. */
export function clipRing(ring: ArrayLike<number>, convex: [number, number][]): number[] {
  let pts = Array.from(ring);
  for (let e = 0; e < convex.length && pts.length; e++) {
    const [ax, ay] = convex[e];
    const [bx, by] = convex[(e + 1) % convex.length];
    const side = (x: number, y: number) => (by - ay) * (x - ax) - (bx - ax) * (y - ay);
    const out: number[] = [];
    const n = pts.length;
    for (let i = 0; i < n; i += 2) {
      const px = pts[(i - 2 + n) % n], py = pts[(i - 1 + n) % n];
      const cx = pts[i], cy = pts[i + 1];
      const dp = side(px, py), dc = side(cx, cy);
      if (dp >= 0 !== dc >= 0) {
        const t = dp / (dp - dc);
        out.push(px + (cx - px) * t, py + (cy - py) * t);
      }
      if (dc >= 0) out.push(cx, cy);
    }
    pts = out;
  }
  return pts;
}

/** Clip a polyline to a convex clockwise polygon; may split into several. */
export function clipLine(line: ArrayLike<number>, convex: [number, number][]): number[][] {
  const out: number[][] = [];
  let cur: number[] | null = null;
  for (let i = 2; i < line.length; i += 2) {
    const ax = line[i - 2], ay = line[i - 1], bx = line[i], by = line[i + 1];
    let t0 = 0, t1 = 1, ok = true;
    for (let e = 0; e < convex.length && ok; e++) {
      const [px, py] = convex[e];
      const [qx, qy] = convex[(e + 1) % convex.length];
      const da = (qy - py) * (ax - px) - (qx - px) * (ay - py);
      const db = (qy - py) * (bx - px) - (qx - px) * (by - py);
      if (da < 0 && db < 0) ok = false;
      else if (da < 0) t0 = Math.max(t0, da / (da - db));
      else if (db < 0) t1 = Math.min(t1, da / (da - db));
    }
    if (!ok || t0 >= t1) {
      cur = null;
      continue;
    }
    if (!cur || t0 > 0) {
      cur = [ax + (bx - ax) * t0, ay + (by - ay) * t0];
      out.push(cur);
    }
    cur.push(ax + (bx - ax) * t1, ay + (by - ay) * t1);
    if (t1 < 1) cur = null;
  }
  return out;
}

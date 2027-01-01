import earcut from "earcut";
import { shapeOutline } from "./geo";
import { ringArea } from "./features";
import type { LayerGeometry, Shape } from "./types";

/** Any offset this low lands on the print bed, whatever the base thickness. */
export const TO_FLOOR = -1e6;
/** How far draped parts reach below the surface so slicers fuse them, in mm. */
export const SINK = 0.5;

/** Ground height in mm (1x) at model coordinates x, z. */
export type Ground = (x: number, z: number) => number;

/** Growable buffers; plain arrays are too slow past a million numbers. */
export class Builder {
  private p = new Float32Array(3072);
  private o = new Float32Array(1024);
  private i = new Uint32Array(4096);
  count = 0;
  indexCount = 0;

  vertex(x: number, ground: number, z: number, offset: number): number {
    const k = this.count * 3;
    if (k + 3 > this.p.length) {
      const p = new Float32Array(this.p.length * 2);
      p.set(this.p);
      this.p = p;
      const o = new Float32Array(this.o.length * 2);
      o.set(this.o);
      this.o = o;
    }
    this.p[k] = x;
    this.p[k + 1] = ground;
    this.p[k + 2] = z;
    this.o[this.count] = offset;
    return this.count++;
  }
  tri(a: number, b: number, c: number) {
    if (this.indexCount + 3 > this.i.length) {
      const i = new Uint32Array(this.i.length * 2);
      i.set(this.i);
      this.i = i;
    }
    this.i[this.indexCount++] = a;
    this.i[this.indexCount++] = b;
    this.i[this.indexCount++] = c;
  }
  /** Counter-clockwise quad seen from outside. */
  quad(a: number, b: number, c: number, d: number) {
    this.tri(a, b, c);
    this.tri(a, c, d);
  }
  build(): LayerGeometry {
    return {
      position: this.p.slice(0, this.count * 3),
      offset: this.o.slice(0, this.count),
      index: this.i.slice(0, this.indexCount),
    };
  }
}

export interface Grid {
  cols: number;
  rows: number;
  /** x, z in mm per vertex; row 0 is north. */
  xz: Float32Array;
  /** Two triangles per cell, counter-clockwise from above. */
  tris: Uint32Array;
  /** Boundary vertices, clockwise from above starting at the north-west. */
  ring: Uint32Array;
}

/**
 * A regular grid warped onto the chosen outline. Because vertices lie exactly
 * on the boundary, circular and hexagonal models get clean, watertight edges
 * without any boolean operations.
 */
export function buildGrid(shape: Shape, width: number, height: number, resolution: number): Grid {
  const longest = Math.max(width, height);
  // Odd counts give round shapes a true centre vertex.
  const side = (len: number) => Math.max(8, Math.round(((len / longest) * resolution) / 2) * 2) + 1;
  const cols = side(width), rows = side(height);
  const xz = new Float32Array(cols * rows * 2);

  const ringList: number[] = [];
  for (let c = 0; c < cols - 1; c++) ringList.push(c);
  for (let r = 0; r < rows - 1; r++) ringList.push(r * cols + cols - 1);
  for (let c = cols - 1; c > 0; c--) ringList.push((rows - 1) * cols + c);
  for (let r = rows - 1; r > 0; r--) ringList.push(r * cols);

  const radial = shape === "circle" || shape === "hexagon";
  const perimeter = ringList.length;
  let at: (t: number) => [number, number] = () => [0, 0];
  if (shape === "circle")
    at = (t) => {
      const a = (0.75 - 2 * t) * Math.PI;
      return [Math.cos(a), Math.sin(a)];
    };
  else if (shape === "hexagon") {
    const corners = shapeOutline("hexagon");
    // Snap the six corners to real boundary vertices so they print crisp.
    const snap = corners.map((_, i) => Math.round((i / 6 + 1 / 24) * perimeter) / perimeter);
    at = (t) => {
      const u = t < snap[0] ? t + 1 : t;
      let k = 5;
      while (k > 0 && u < snap[k]) k--;
      const end = k === 5 ? snap[0] + 1 : snap[k + 1];
      const f = (u - snap[k]) / (end - snap[k]);
      const [ax, ay] = corners[k], [bx, by] = corners[(k + 1) % 6];
      return [ax + (bx - ax) * f, ay + (by - ay) * f];
    };
  }

  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const u = (c / (cols - 1)) * 2 - 1;
      const v = 1 - (r / (rows - 1)) * 2;
      let x = u, y = v;
      if (radial) {
        const d = Math.max(Math.abs(u), Math.abs(v));
        if (d > 0) {
          const su = u / d, sv = v / d;
          // Position along the square's perimeter, clockwise from north-west.
          const t = sv >= 1 - 1e-9 ? (su + 1) / 8 : su >= 1 - 1e-9 ? 0.25 + (1 - sv) / 8
            : sv <= -1 + 1e-9 ? 0.5 + (1 - su) / 8 : 0.75 + (sv + 1) / 8;
          const [ox, oy] = at(t >= 1 ? t - 1 : t);
          x = ox * d;
          y = oy * d;
        }
      }
      const i = (r * cols + c) * 2;
      xz[i] = (x * width) / 2;
      xz[i + 1] = (-y * height) / 2;
    }

  const tris = new Uint32Array((cols - 1) * (rows - 1) * 6);
  let k = 0;
  for (let r = 0; r < rows - 1; r++)
    for (let c = 0; c < cols - 1; c++) {
      const a = r * cols + c, b = a + cols, d = a + 1, e = b + 1;
      // Point diagonals at the centre, otherwise round corners get slivers.
      const nwse = c * 2 < cols - 1 === r * 2 < rows - 1;
      tris.set(nwse ? [a, b, e, a, e, d] : [a, b, d, b, e, d], k);
      k += 6;
    }
  return { cols, rows, xz, tris, ring: Uint32Array.from(ringList) };
}

/** Watertight block: the grid on top, vertical walls, and a flat underside. */
export function terrainSolid(grid: Grid, ground: Float32Array): LayerGeometry {
  const b = new Builder();
  const n = ground.length;
  for (let i = 0; i < n; i++) b.vertex(grid.xz[i * 2], ground[i], grid.xz[i * 2 + 1], 0);
  for (let i = 0; i < grid.tris.length; i += 3) b.tri(grid.tris[i], grid.tris[i + 1], grid.tris[i + 2]);
  const m = grid.ring.length;
  for (const v of grid.ring) b.vertex(grid.xz[v * 2], 0, grid.xz[v * 2 + 1], TO_FLOOR);
  const centre = b.vertex(0, 0, 0, TO_FLOOR);
  for (let i = 0; i < m; i++) {
    const j = (i + 1) % m;
    b.quad(grid.ring[i], grid.ring[j], n + j, n + i);
    b.tri(centre, n + i, n + j);
  }
  return b.build();
}

/**
 * Turns "coverage" values on the grid (>= 0.5 is inside) into a thin solid
 * that follows the terrain exactly. Each terrain triangle is clipped at the
 * 0.5 isoline, so shorelines are smooth rather than stair-stepped.
 */
export function coverageSolid(grid: Grid, ground: Float32Array, coverage: Float32Array): LayerGeometry {
  const b = new Builder();
  // Key: a grid vertex, or the crossing on the edge between two of them.
  const ids = new Map<number, number>();
  const n = ground.length;
  const inside = (i: number) => coverage[i] >= 0.5;
  const make = (key: number, x: number, h: number, z: number) => {
    let id = ids.get(key);
    if (id === undefined) {
      id = b.vertex(x, h, z, 1);
      b.vertex(x, h, z, -SINK);
      ids.set(key, id);
    }
    return id;
  };
  const corner = (i: number) => make(i, grid.xz[i * 2], ground[i], grid.xz[i * 2 + 1]);
  const crossing = (p: number, q: number) => {
    const a = Math.min(p, q), c = Math.max(p, q);
    // Keep crossings off the vertices themselves, or triangles collapse.
    const t = Math.max(0.02, Math.min(0.98, (0.5 - coverage[a]) / (coverage[c] - coverage[a])));
    return make(
      (a + 1) * n + c,
      grid.xz[a * 2] + (grid.xz[c * 2] - grid.xz[a * 2]) * t,
      ground[a] + (ground[c] - ground[a]) * t,
      grid.xz[a * 2 + 1] + (grid.xz[c * 2 + 1] - grid.xz[a * 2 + 1]) * t,
    );
  };
  // Directed edges used once are the border and need a wall.
  const edges = new Map<number, [number, number]>();
  const edge = (p: number, q: number) => {
    const rev = q * 4294967 + p;
    if (!edges.delete(rev)) edges.set(p * 4294967 + q, [p, q]);
  };
  const poly: number[] = [];
  for (let i = 0; i < grid.tris.length; i += 3) {
    poly.length = 0;
    for (let k = 0; k < 3; k++) {
      const p = grid.tris[i + k], q = grid.tris[i + ((k + 1) % 3)];
      if (inside(p)) poly.push(corner(p));
      if (inside(p) !== inside(q)) poly.push(crossing(p, q));
    }
    for (let k = 2; k < poly.length; k++) {
      b.tri(poly[0], poly[k - 1], poly[k]);
      b.tri(poly[0] + 1, poly[k] + 1, poly[k - 1] + 1);
    }
    for (let k = 0; k < poly.length; k++) edge(poly[k], poly[(k + 1) % poly.length]);
  }
  for (const [p, q] of edges.values()) b.quad(p, p + 1, q + 1, q);
  return b.build();
}

/** Drop near-duplicate points and add points so the line can follow terrain. */
export function resampleLine(line: ArrayLike<number>, minStep: number, maxStep: number): { pts: number[]; src: number[] } {
  const pts = [line[0], line[1]], src = [0];
  const last = line.length / 2 - 1;
  for (let i = 1; i <= last; i++) {
    const px = pts[pts.length - 2], py = pts[pts.length - 1];
    const dx = line[i * 2] - px, dy = line[i * 2 + 1] - py;
    const d = Math.hypot(dx, dy);
    if (d < minStep && i < last) continue;
    if (d < 1e-6) continue;
    const steps = Math.ceil(d / maxStep);
    const from = src[src.length - 1];
    for (let s = 1; s <= steps; s++) {
      pts.push(px + (dx * s) / steps, py + (dy * s) / steps);
      src.push(from + ((i - from) * s) / steps);
    }
  }
  return { pts, src };
}

/** Indices emitted per ribbon step, so callers can reveal it progressively. */
export const RIBBON_STRIDE = 24;

/**
 * A closed, flat-topped band following the ground. `line` is flat x,z in mm.
 * Returns the source index for each cross-section that was written.
 */
export function addRibbon(
  b: Builder,
  line: ArrayLike<number>,
  width: number,
  ground: Ground,
  maxStep: number,
  raise = 1,
  /** Round off bends tighter than the ribbon is wide, which would fold over. */
  relax = false,
): number[] {
  if (line.length < 4) return [];
  const { pts, src } = resampleLine(line, Math.min(width * 0.35, maxStep * 0.9), maxStep);
  const n = pts.length / 2;
  if (n < 2) return [];
  if (relax) relaxLine(pts, width * 0.6);
  const first = b.count;
  const hw = width / 2;
  const edge = new Float32Array(n * 4), high = new Float32Array(n), low = new Float32Array(n), centre = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = pts[i * 2], z = pts[i * 2 + 1];
    const a = Math.max(0, i - 1), c = Math.min(n - 1, i + 1);
    let ux = x - pts[a * 2], uz = z - pts[a * 2 + 1];
    let vx = pts[c * 2] - x, vz = pts[c * 2 + 1] - z;
    const lu = Math.hypot(ux, uz), lv = Math.hypot(vx, vz);
    if (lu > 0) { ux /= lu; uz /= lu; } else { ux = vx / lv; uz = vz / lv; }
    if (lv > 0) { vx /= lv; vz /= lv; } else { vx = ux; vz = uz; }
    let tx = ux + vx, tz = uz + vz;
    const lt = Math.hypot(tx, tz);
    // Full reversal (out-and-back): there is no miter, keep the old heading.
    if (lt < 0.05) { tx = ux; tz = uz; } else { tx /= lt; tz /= lt; }
    const miter = Math.min(1.6, 1 / Math.max(0.3, tx * ux + tz * uz));
    const nx = tz * hw * miter, nz = -tx * hw * miter;
    const gl = ground(x + nx, z + nz), gr = ground(x - nx, z - nz), gc = ground(x, z);
    edge.set([x + nx, z + nz, x - nx, z - nz], i * 4);
    high[i] = Math.max(gl, gr, gc);
    low[i] = Math.min(gl, gr, gc);
    centre[i] = gc;
  }
  // On side slopes the uphill edge jumps about with every bend. Averaging
  // along the line gives a clean crest that still never dips underground.
  const reach = Math.max(1, Math.min(8, Math.round((width * 1.5) / maxStep)));
  for (let i = 0; i < n; i++) {
    let sum = 0, count = 0;
    for (let j = Math.max(0, i - reach); j <= Math.min(n - 1, i + reach); j++, count++) sum += high[j];
    const top = Math.max(centre[i], sum / count), [lx, lz, rx, rz] = edge.subarray(i * 4, i * 4 + 4);
    b.vertex(lx, top, lz, raise);
    b.vertex(rx, top, rz, raise);
    b.vertex(rx, low[i], rz, -SINK);
    b.vertex(lx, low[i], lz, -SINK);
  }
  b.quad(first + 3, first + 2, first + 1, first);
  for (let i = 0; i < n - 1; i++) {
    const p = first + i * 4, q = p + 4;
    b.quad(p, p + 1, q + 1, q);
    b.quad(p + 1, p + 2, q + 2, q + 1);
    b.quad(p + 2, p + 3, q + 3, q + 2);
    b.quad(p + 3, p, q, q + 3);
  }
  const e = first + (n - 1) * 4;
  b.quad(e, e + 1, e + 2, e + 3);
  return src;
}

/** Smooth a line in place by about `sigma`, keeping its two ends fixed. */
function relaxLine(pts: { length: number; [i: number]: number }, sigma: number) {
  const n = pts.length / 2;
  let length = 0;
  for (let i = 1; i < n; i++) length += Math.hypot(pts[i * 2] - pts[i * 2 - 2], pts[i * 2 + 1] - pts[i * 2 - 1]);
  // Each 1-2-1 pass adds half a step squared of variance.
  const passes = Math.min(60, Math.ceil(2 * (sigma / (length / (n - 1) || 1)) ** 2));
  for (let k = 0; k < passes; k++) {
    let px = pts[0], pz = pts[1];
    for (let i = 1; i < n - 1; i++) {
      const x = pts[i * 2], z = pts[i * 2 + 1];
      pts[i * 2] = (px + 2 * x + pts[i * 2 + 2]) / 4;
      pts[i * 2 + 1] = (pz + 2 * z + pts[i * 2 + 3]) / 4;
      px = x;
      pz = z;
    }
  }
}

/** Vertical extrusion of a polygon with holes. Rings are flat x,z in mm. */
export function addPrism(
  b: Builder,
  rings: ArrayLike<number>[],
  top: { ground: number; offset: number },
  bottom: { ground: number; offset: number },
) {
  const clean = rings.map(openRing).filter((r) => r.length >= 6);
  if (!clean.length) return;
  const flat: number[] = [], holes: number[] = [];
  clean.forEach((r, i) => {
    // Outer rings one way, holes the other, so every wall faces outwards.
    const ccw = ringArea(r) > 0;
    const ring = ccw === (i === 0) ? r : reversed(r);
    if (i) holes.push(flat.length / 2);
    for (const v of ring) flat.push(v);
  });
  const tris = earcut(flat, holes);
  if (!tris.length) return;
  const n = flat.length / 2, base = b.count;
  for (let i = 0; i < n; i++) b.vertex(flat[i * 2], top.ground, flat[i * 2 + 1], top.offset);
  for (let i = 0; i < n; i++) b.vertex(flat[i * 2], bottom.ground, flat[i * 2 + 1], bottom.offset);
  for (let i = 0; i < tris.length; i += 3) {
    const [p, q, r] = [tris[i], tris[i + 1], tris[i + 2]];
    const cross = (flat[q * 2] - flat[p * 2]) * (flat[r * 2 + 1] - flat[p * 2 + 1]) -
      (flat[q * 2 + 1] - flat[p * 2 + 1]) * (flat[r * 2] - flat[p * 2]);
    // +z points south, so positive cross in (x, z) is clockwise from above.
    const [s, t] = cross > 0 ? [r, q] : [q, r];
    b.tri(base + p, base + s, base + t);
    b.tri(base + n + p, base + n + t, base + n + s);
  }
  let start = 0;
  for (let k = 0; k < clean.length; k++) {
    const len = (holes[k] ?? n) - start;
    for (let i = 0; i < len; i++) {
      const p = base + start + i, q = base + start + ((i + 1) % len);
      b.quad(p, q, q + n, p + n);
    }
    start += len;
  }
}

function openRing(r: ArrayLike<number>): number[] {
  const out: number[] = [];
  for (let i = 0; i < r.length; i += 2) {
    const k = out.length;
    if (k && Math.abs(out[k - 2] - r[i]) < 1e-5 && Math.abs(out[k - 1] - r[i + 1]) < 1e-5) continue;
    out.push(r[i], r[i + 1]);
  }
  while (out.length > 2 && Math.abs(out[0] - out[out.length - 2]) < 1e-5 && Math.abs(out[1] - out[out.length - 1]) < 1e-5)
    out.length -= 2;
  return out;
}

function reversed(r: number[]): number[] {
  const out: number[] = [];
  for (let i = r.length - 2; i >= 0; i -= 2) out.push(r[i], r[i + 1]);
  return out;
}

/** Cylinder for start and finish pins. */
export function addDisc(b: Builder, x: number, z: number, radius: number, ground: Ground, raise: number) {
  const ring: number[] = [];
  let hi = ground(x, z), lo = hi;
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    const px = x + Math.cos(a) * radius, pz = z + Math.sin(a) * radius;
    ring.push(px, pz);
    const g = ground(px, pz);
    hi = Math.max(hi, g);
    lo = Math.min(lo, g);
  }
  addPrism(b, [ring], { ground: hi, offset: raise }, { ground: lo, offset: -SINK });
}

export interface BakeParams {
  base: number;
  verticalScale: number;
  /** Multiplies positive offsets only; sinks stay put. */
  raise: number;
}

/** Final height of one vertex. The preview's vertex shader mirrors this line. */
export const bakeHeight = (ground: number, offset: number, p: BakeParams) =>
  Math.max(0, p.base + ground * p.verticalScale + (offset > 0 ? offset * p.raise : offset));

export function bake(g: LayerGeometry, p: BakeParams): Float32Array {
  const out = Float32Array.from(g.position);
  for (let i = 0, k = 1; i < g.offset.length; i++, k += 3) out[k] = bakeHeight(out[k], g.offset[i], p);
  return out;
}

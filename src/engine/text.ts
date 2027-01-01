import { ringArea } from "./features";
import { addPrism, type Builder, SINK } from "./mesh";

/** three.js "typeface.json" font. */
export interface Font {
  glyphs: Record<string, { ha: number; o?: string }>;
  resolution: number;
}

interface Glyph {
  advance: number;
  polys: number[][][];
}
const cache = new WeakMap<Font, Map<string, Glyph>>();

function glyph(font: Font, ch: string): Glyph | null {
  let map = cache.get(font);
  if (!map) cache.set(font, (map = new Map()));
  const hit = map.get(ch);
  if (hit) return hit;
  const g = font.glyphs[ch] ?? font.glyphs[ch.normalize("NFD")[0]];
  if (!g) return null;
  const rings: number[][] = [];
  const t = g.o ? g.o.split(" ") : [];
  const s = 1 / font.resolution;
  let ring: number[] = [], x = 0, y = 0;
  const STEPS = 6;
  for (let i = 0; i < t.length; ) {
    const op = t[i++];
    if (op === "m") {
      if (ring.length) rings.push(ring);
      x = +t[i++] * s;
      y = +t[i++] * s;
      ring = [x, y];
    } else if (op === "l") {
      x = +t[i++] * s;
      y = +t[i++] * s;
      ring.push(x, y);
    } else if (op === "q") {
      // typeface.json stores the end point first, then the control point.
      const ex = +t[i++] * s, ey = +t[i++] * s, cx = +t[i++] * s, cy = +t[i++] * s;
      for (let k = 1; k <= STEPS; k++) {
        const u = k / STEPS, v = 1 - u;
        ring.push(v * v * x + 2 * v * u * cx + u * u * ex, v * v * y + 2 * v * u * cy + u * u * ey);
      }
      x = ex;
      y = ey;
    } else if (op === "b") {
      const ex = +t[i++] * s, ey = +t[i++] * s, ax = +t[i++] * s, ay = +t[i++] * s, bx = +t[i++] * s, by = +t[i++] * s;
      for (let k = 1; k <= STEPS; k++) {
        const u = k / STEPS, v = 1 - u;
        ring.push(
          v ** 3 * x + 3 * v * v * u * ax + 3 * v * u * u * bx + u ** 3 * ex,
          v ** 3 * y + 3 * v * v * u * ay + 3 * v * u * u * by + u ** 3 * ey,
        );
      }
      x = ex;
      y = ey;
    }
  }
  if (ring.length) rings.push(ring);
  const out = { advance: g.ha * s, polys: nest(rings) };
  map.set(ch, out);
  return out;
}

/** Attach each hole to the outline containing it; fonts list them in any order. */
function nest(rings: number[][]): number[][][] {
  const areas = rings.map(ringArea);
  const main = areas.reduce((a, v) => (Math.abs(v) > Math.abs(a) ? v : a), 0);
  const outers = rings.filter((_, i) => areas[i] * main > 0).map((r) => [r]);
  rings.forEach((r, i) => {
    if (areas[i] * main < 0) outers.find(([o]) => contains(o, r[0], r[1]))?.push(r);
  });
  return outers;
}

function contains(ring: number[], x: number, y: number): boolean {
  let odd = false;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2)
    if (ring[i + 1] > y !== ring[j + 1] > y &&
      x < ((ring[j] - ring[i]) * (y - ring[i + 1])) / (ring[j + 1] - ring[i + 1]) + ring[i]) odd = !odd;
  return odd;
}

/** Width in the same unit as `size`. */
export function measureText(font: Font, text: string, size: number): number {
  let w = 0;
  for (const ch of text) w += glyph(font, ch)?.advance ?? 0.3;
  return w * size;
}

export interface TextOptions {
  x: number;
  z: number;
  /** Cap-to-baseline scale in mm. */
  size: number;
  /** Degrees, counter-clockwise seen from above. */
  rotation?: number;
  /** Lowest and highest ground under a footprint; one level per letter. */
  ground: (x: number, z: number) => number;
  raise?: number;
}

/** Centred, extruded text. Each letter is level but steps with the terrain. */
export function addText(b: Builder, font: Font, text: string, o: TextOptions) {
  const a = ((o.rotation ?? 0) * Math.PI) / 180;
  const cos = Math.cos(a), sin = Math.sin(a);
  let pen = -measureText(font, text, 1) / 2;
  const place = (gx: number, gy: number): [number, number] => {
    const px = (pen + gx) * o.size, py = (gy - 0.36) * o.size;
    return [o.x + px * cos - py * sin, o.z - (px * sin + py * cos)];
  };
  for (const ch of text) {
    const g = glyph(font, ch);
    if (!g) {
      pen += 0.3;
      continue;
    }
    let hi = -Infinity, lo = Infinity;
    for (let i = 0; i <= 2; i++)
      for (let j = 0; j <= 2; j++) {
        const [x, z] = place((g.advance * i) / 2, (0.72 * j) / 2);
        const h = o.ground(x, z);
        hi = Math.max(hi, h);
        lo = Math.min(lo, h);
      }
    for (const poly of g.polys)
      addPrism(
        b,
        poly.map((r) => {
          const q: number[] = [];
          for (let i = 0; i < r.length; i += 2) q.push(...place(r[i], r[i + 1]));
          return q;
        }),
        { ground: hi, offset: o.raise ?? 1 },
        { ground: lo, offset: -SINK },
      );
    pen += g.advance;
  }
}

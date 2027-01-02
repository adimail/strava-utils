import * as THREE from "three";
import type { Units } from "@/app/format";
import { shapeOutline } from "@/engine/geo";
import { groundSampler, plateSize } from "@/engine/model";
import type { TerrainResult } from "@/engine/protocol";
import type { ModelSettings } from "@/engine/settings";

/** Surface height in mm at model x, z for the current sliders. */
export function surfaceAt(t: TerrainResult, s: Pick<ModelSettings, "base" | "verticalScale">) {
  const g = groundSampler(t);
  return (x: number, z: number) => s.base + g(x, z) * s.verticalScale;
}

export function insideShape(t: TerrainResult, x: number, z: number): boolean {
  const px = (x / t.widthMm) * 2, py = (-z / t.heightMm) * 2;
  if (t.region.shape === "circle") return px * px + py * py <= 1;
  const o = shapeOutline(t.region.shape);
  return o.every(([ax, ay], i) => {
    const [bx, by] = o[(i + 1) % o.length];
    return (by - ay) * (px - ax) - (bx - ax) * (py - ay) >= 0;
  });
}

/** March a ray against the heightfield. Far cheaper than testing triangles. */
export function pick(t: TerrainResult, s: ModelSettings, ray: THREE.Ray): THREE.Vector3 | null {
  const height = surfaceAt(t, s);
  const top = s.base + t.maxGround * s.verticalScale;
  const box = new THREE.Box3(
    new THREE.Vector3(-t.widthMm / 2, 0, -t.heightMm / 2), new THREE.Vector3(t.widthMm / 2, top + 0.1, t.heightMm / 2));
  const p = new THREE.Vector3();
  if (!box.containsPoint(ray.origin) && !ray.intersectBox(box, p)) return null;
  const from = box.containsPoint(ray.origin) ? 0 : p.distanceTo(ray.origin);
  const step = t.size / 300, span = t.size * 3;
  const below = (d: number) => {
    ray.at(d, p);
    return insideShape(t, p.x, p.z) && p.y <= height(p.x, p.z);
  };
  for (let d = from; d < from + span; d += step) {
    if (!below(d)) {
      if (p.y < 0) return null;
      continue;
    }
    let lo = d - step, hi = d;
    for (let i = 0; i < 12; i++) {
      const mid = (lo + hi) / 2;
      if (below(mid)) hi = mid;
      else lo = mid;
    }
    ray.at(hi, p);
    return p.clone();
  }
  return null;
}

/** How far from `target`, looking back along `dir`, the last bit of ground is. */
export function surfaceDistance(t: TerrainResult, s: ModelSettings, target: THREE.Vector3, dir: THREE.Vector3): number {
  const height = surfaceAt(t, s), step = t.size / 60;
  for (let d = t.size * 1.6; d > 0; d -= step) {
    const x = target.x + dir.x * d, y = target.y + dir.y * d, z = target.z + dir.z * d;
    if (y <= s.base + t.maxGround * s.verticalScale && insideShape(t, x, z) && y <= height(x, z)) return d;
  }
  return 0;
}

const summits = new WeakMap<TerrainResult, number>();
/** Offset of the highest vertex. Cached: flyovers ask on every frame. */
function summit(t: TerrainResult): number {
  let best = summits.get(t);
  if (best !== undefined) return best;
  const pos = t.layer.position;
  best = 0;
  for (let i = 1; i < pos.length; i += 3) if (pos[i] > pos[best + 1]) best = i - 1;
  summits.set(t, best);
  return best;
}

/** Points enclosing the finished model, used for framing shots. */
export function modelHull(t: TerrainResult, s: ModelSettings): THREE.Vector3[] {
  const top = s.base + t.maxGround * s.verticalScale;
  const pts: THREE.Vector3[] = [];
  const outline = t.region.shape === "circle" ? shapeOutline("circle").filter((_, i) => i % 8 === 0) : shapeOutline(t.region.shape);
  const height = surfaceAt(t, s);
  for (const [x, y] of outline) {
    const px = (x * t.widthMm) / 2, pz = (-y * t.heightMm) / 2;
    pts.push(new THREE.Vector3(px, 0, pz), new THREE.Vector3(px, height(px, pz), pz));
  }
  // The true summit, wherever it is, rather than a loose bounding box.
  const pos = t.layer.position, best = summit(t);
  pts.push(new THREE.Vector3(pos[best], top, pos[best + 2]));
  if (s.plate) {
    const p = plateSize(t.region.shape, t.widthMm, t.heightMm);
    pts.push(new THREE.Vector3(-p.width / 2, s.base, p.outer), new THREE.Vector3(p.width / 2, s.base, p.outer),
      new THREE.Vector3(-p.width / 2, 0, p.outer), new THREE.Vector3(p.width / 2, 0, p.outer));
  }
  return pts;
}

/** Fraction of route distance to a fractional track index, and back. */
export function indexAt(dist: Float64Array, fraction: number): number {
  const d = fraction * dist[dist.length - 1];
  let lo = 0, hi = dist.length - 1;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (dist[m] <= d) lo = m;
    else hi = m;
  }
  const run = dist[hi] - dist[lo];
  return run > 0 ? lo + (d - dist[lo]) / run : lo;
}

export function pointAt(t: TerrainResult, s: ModelSettings, fraction: number): THREE.Vector3 {
  const f = indexAt(t.series.dist, fraction), i = Math.floor(f), a = f - i;
  const j = Math.min(i + 1, t.route.length / 2 - 1);
  const x = t.route[i * 2] * (1 - a) + t.route[j * 2] * a;
  const z = t.route[i * 2 + 1] * (1 - a) + t.route[j * 2 + 1] * a;
  return new THREE.Vector3(x, surfaceAt(t, s)(x, z) + s.routeHeight, z);
}

const KM = [0.05, 0.1, 0.25, 0.5, 1, 2, 5, 10, 20, 50, 100, 200];

/** Spacing of the floor rings: the round distance that suits the model. */
export function ringStep(t: TerrainResult, units: Units): { mm: number; label: string } {
  const unit = units === "metric" ? 1000 : 1609.344;
  const fits = (d: number) => Math.abs(Math.log((d * unit * t.scale) / (t.size * 0.3)));
  const d = KM.reduce((a, b) => (fits(b) < fits(a) ? b : a));
  return { mm: d * unit * t.scale, label: `${d} ${units === "metric" ? "km" : "mi"}` };
}

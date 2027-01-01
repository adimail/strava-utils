import * as THREE from "three";
import type { TerrainResult } from "@/engine/protocol";
import type { ModelSettings } from "@/engine/settings";
import { modelHull, pointAt } from "./ground";

export interface Shot {
  position: THREE.Vector3;
  target: THREE.Vector3;
}

export const FOV = 30;
/** Direction from the model towards the camera. */
export const VIEWS = {
  hero: new THREE.Vector3(0.55, 0.72, 1),
  top: new THREE.Vector3(0, 1, 0.0001),
  front: new THREE.Vector3(0, 0.16, 1),
  side: new THREE.Vector3(1, 0.16, 0),
};
export type ViewName = keyof typeof VIEWS;

/** Move along `direction` until every point fits the frame, then centre it. */
export function frame(points: THREE.Vector3[], direction: THREE.Vector3, aspect: number, margin = 0.1): Shot {
  const cam = new THREE.PerspectiveCamera(FOV, aspect, 1, 10000);
  const dir = direction.clone().normalize();
  const target = points.reduce((a, p) => a.add(p), new THREE.Vector3()).divideScalar(points.length);
  let distance = 500;
  const v = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3();
  for (let pass = 0; pass < 12; pass++) {
    cam.position.copy(target).addScaledVector(dir, distance);
    cam.lookAt(target);
    cam.updateMatrixWorld();
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const p of points) {
      v.copy(p).project(cam);
      x0 = Math.min(x0, v.x);
      x1 = Math.max(x1, v.x);
      y0 = Math.min(y0, v.y);
      y1 = Math.max(y1, v.y);
    }
    const half = distance * Math.tan((FOV * Math.PI) / 360);
    cam.matrixWorld.extractBasis(right, up, v);
    target.addScaledVector(right, ((x0 + x1) / 2) * half * aspect).addScaledVector(up, ((y0 + y1) / 2) * half);
    distance *= Math.max((x1 - x0) / 2, (y1 - y0) / 2) / (1 - margin);
  }
  return { position: target.clone().addScaledVector(dir, distance), target };
}

const ease = (t: number) => t * t * (3 - 2 * t);

/**
 * A slow orbit that follows the playhead. A pure function of `t`, shared by
 * live playback and frame-exact video export.
 */
export function flyover(t: TerrainResult, s: ModelSettings, fraction: number, aspect: number): Shot {
  const wide = frame(modelHull(t, s), azimuth(0.5 + fraction * 3.6, 0.62), aspect, 0.08);
  // Average around the playhead, or switchbacks would shake the camera.
  const focus = new THREE.Vector3();
  const N = 24, W = 0.07;
  for (let i = 0; i <= N; i++) focus.add(pointAt(t, s, Math.max(0, Math.min(1, fraction + (i / N - 0.5) * W * 2))));
  focus.divideScalar(N + 1);
  const close = {
    target: focus,
    position: focus.clone().addScaledVector(azimuth(0.5 + fraction * 3.6, 0.55), wide.position.distanceTo(wide.target) * 0.5),
  };
  // Start wide, move in, and pull back out for the finish.
  const k = Math.min(ease(Math.min(1, fraction / 0.14)), ease(Math.min(1, (1 - fraction) / 0.14)));
  return { position: wide.position.lerp(close.position, k), target: wide.target.lerp(close.target, k) };
}

export function turntable(t: TerrainResult, s: ModelSettings, fraction: number, aspect: number): Shot {
  // One fixed distance that suits the widest angle, so the zoom never pulses.
  const hull = modelHull(t, s);
  let worst = 0;
  const target = new THREE.Vector3(0, (s.base + t.maxGround * s.verticalScale) * 0.35, 0);
  for (let i = 0; i < 8; i++) {
    const f = frame(hull, azimuth((i / 8) * Math.PI * 2, 0.55), aspect, 0.1);
    worst = Math.max(worst, f.position.distanceTo(target));
  }
  return { target, position: target.clone().addScaledVector(azimuth(0.5 + fraction * Math.PI * 2, 0.55), worst) };
}

function azimuth(angle: number, elevation: number): THREE.Vector3 {
  return new THREE.Vector3(Math.sin(angle) * Math.cos(elevation), Math.sin(elevation), Math.cos(angle) * Math.cos(elevation));
}

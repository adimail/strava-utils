import * as THREE from "three";
import type {
  GeoPoint,
  ProjectionSystem,
} from "../projection/coordinateTransform";

function smoothPath(
  points: THREE.Vector3[],
  windowSize: number = 7,
): THREE.Vector3[] {
  const result: THREE.Vector3[] = [];
  const half = Math.floor(windowSize / 2);

  for (let i = 0; i < points.length; i++) {
    const avg = new THREE.Vector3(0, 0, 0);
    let totalWeight = 0;

    for (let j = -half; j <= half; j++) {
      const idx = i + j;
      if (idx >= 0 && idx < points.length) {
        const weight = 1 - Math.abs(j) / (half + 1);
        avg.addScaledVector(points[idx], weight);
        totalWeight += weight;
      }
    }
    result.push(avg.divideScalar(totalWeight));
  }
  return result;
}

export function projectRouteToTerrain(
  points: GeoPoint[],
  projection: ProjectionSystem,
  elevationGrid: { data: Float32Array; resolution: number } | null,
  bbox: any,
  minElevation: number,
  verticalExaggeration: number,
  routeHeight: number,
  routeWidth: number,
): THREE.BufferGeometry {
  const topLeft = projection.toCartesian({
    lat: bbox.maxLat,
    lon: bbox.minLon,
  });
  const topRight = projection.toCartesian({
    lat: bbox.maxLat,
    lon: bbox.maxLon,
  });
  const bottomLeft = projection.toCartesian({
    lat: bbox.minLat,
    lon: bbox.minLon,
  });

  const widthMeters = Math.abs(topRight.x - topLeft.x);
  const heightMeters = Math.abs(bottomLeft.y - topLeft.y);
  const gridOriginX = topLeft.x;
  const gridOriginZ = -topLeft.y;

  const res = elevationGrid?.resolution || 2;
  const stepX = widthMeters / (res - 1);
  const stepZ = heightMeters / (res - 1);

  const terrainPoints: THREE.Vector3[] = points.map((p) => {
    const cart = projection.toCartesian(p);
    let y = cart.z;

    if (elevationGrid) {
      const gridX = (cart.x - gridOriginX) / stepX;
      const gridZ = (-cart.y - gridOriginZ) / stepZ;
      const col = Math.max(0, Math.min(res - 1, gridX));
      const row = Math.max(0, Math.min(res - 1, gridZ));
      const col0 = Math.floor(col);
      const row0 = Math.floor(row);
      const tx = col - col0;
      const ty = row - row0;

      const h00 = elevationGrid.data[row0 * res + col0];
      const h10 = elevationGrid.data[row0 * res + Math.min(col0 + 1, res - 1)];
      const h01 = elevationGrid.data[Math.min(row0 + 1, res - 1) * res + col0];
      const h11 =
        elevationGrid.data[
          Math.min(row0 + 1, res - 1) * res + Math.min(col0 + 1, res - 1)
        ];

      const rawH =
        (1 - tx) * (1 - ty) * h00 +
        tx * (1 - ty) * h10 +
        (1 - tx) * ty * h01 +
        tx * ty * h11;
      y = minElevation + (rawH - minElevation) * verticalExaggeration;
    }
    return new THREE.Vector3(cart.x, y, -cart.y);
  });

  const valid = terrainPoints.filter((p) => !isNaN(p.x));
  if (valid.length < 2) return new THREE.BufferGeometry();

  const smoothed = smoothPath(valid, 7);
  const curve = new THREE.CatmullRomCurve3(smoothed, false, "centripetal", 0.5);
  const divisions = Math.max(smoothed.length * 4, 800);
  const path = curve.getSpacedPoints(divisions);

  const vertices: number[] = [];
  const indices: number[] = [];
  const UP = new THREE.Vector3(0, 1, 0);

  for (let i = 0; i <= divisions; i++) {
    const p = path[i];
    const tangent = curve.getTangentAt(i / divisions).normalize();
    const side = new THREE.Vector3().crossVectors(tangent, UP).normalize();
    const halfWidth = routeWidth / 2;

    const vLB = p.clone().sub(side.clone().multiplyScalar(halfWidth));
    const vRB = p.clone().add(side.clone().multiplyScalar(halfWidth));
    const vLT = vLB.clone().add(new THREE.Vector3(0, routeHeight, 0));
    const vRT = vRB.clone().add(new THREE.Vector3(0, routeHeight, 0));

    vertices.push(
      vLB.x,
      vLB.y,
      vLB.z,
      vRB.x,
      vRB.y,
      vRB.z,
      vLT.x,
      vLT.y,
      vLT.z,
      vRT.x,
      vRT.y,
      vRT.z,
    );
  }

  for (let i = 0; i < divisions; i++) {
    const c = i * 4;
    const n = (i + 1) * 4;
    indices.push(c + 2, c + 3, n + 2, c + 3, n + 3, n + 2); // Top
    indices.push(c + 0, n + 0, c + 1, c + 1, n + 0, n + 1); // Bottom
    indices.push(c + 0, c + 2, n + 0, c + 2, n + 2, n + 0); // Left
    indices.push(c + 1, n + 1, c + 3, c + 3, n + 1, n + 3); // Right
  }

  indices.push(0, 1, 2, 1, 3, 2); // Start cap
  const last = divisions * 4;
  indices.push(last + 0, last + 2, last + 1, last + 1, last + 2, last + 3); // End cap

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(vertices, 3),
  );
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  return geometry;
}

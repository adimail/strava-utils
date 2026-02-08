import * as THREE from "three";
import type {
  GeoPoint,
  ProjectionSystem,
} from "../projection/coordinateTransform";

export function projectRouteToTerrain(
  points: GeoPoint[],
  projection: ProjectionSystem,
  elevationGrid: { data: Float32Array; resolution: number } | null,
  bbox: any,
  minElevation: number,
  verticalExaggeration: number,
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

  const curvePoints: THREE.Vector3[] = points.map((p) => {
    const cart = projection.toCartesian(p);
    const sceneX = cart.x;
    const sceneZ = -cart.y;

    (p as any)._cachedX = sceneX;
    (p as any)._cachedZ = sceneZ;

    let interpolatedHeight = cart.z;

    if (elevationGrid) {
      const gridX = (sceneX - gridOriginX) / stepX;
      const gridZ = (sceneZ - gridOriginZ) / stepZ;

      const col = Math.max(0, Math.min(res - 1, gridX));
      const row = Math.max(0, Math.min(res - 1, gridZ));

      const col0 = Math.floor(col);
      const col1 = Math.min(col0 + 1, res - 1);
      const row0 = Math.floor(row);
      const row1 = Math.min(row0 + 1, res - 1);

      const tx = col - col0;
      const ty = row - row0;

      const h00 = elevationGrid.data[row0 * res + col0];
      const h10 = elevationGrid.data[row0 * res + col1];
      const h01 = elevationGrid.data[row1 * res + col0];
      const h11 = elevationGrid.data[row1 * res + col1];

      const rawInterpolatedHeight =
        (1 - tx) * (1 - ty) * h00 +
        tx * (1 - ty) * h10 +
        (1 - tx) * ty * h01 +
        tx * ty * h11;

      interpolatedHeight =
        minElevation +
        (rawInterpolatedHeight - minElevation) * verticalExaggeration;
    }

    return new THREE.Vector3(sceneX, interpolatedHeight + 4, sceneZ);
  });

  const validPoints = curvePoints.filter((p) => !isNaN(p.x));
  if (validPoints.length < 2) return new THREE.BufferGeometry();

  const curve = new THREE.CatmullRomCurve3(validPoints);
  return new THREE.TubeGeometry(curve, validPoints.length * 2, 6, 8, false);
}

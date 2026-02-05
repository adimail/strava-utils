import * as THREE from "three";
import type { GeoPoint, ProjectionSystem } from "../projection/coordinateTransform";

export function projectRouteToTerrain(
  points: GeoPoint[],
  projection: ProjectionSystem,
  elevationGrid: { data: Float32Array, resolution: number } | null,
  bbox: any
): THREE.BufferGeometry {
  
  const curvePoints: THREE.Vector3[] = points.map(p => {
    const cart = projection.toCartesian(p);
    let y = cart.z;

    if (elevationGrid && bbox) {
      const latPct = 1 - (p.lat - bbox.minLat) / (bbox.maxLat - bbox.minLat);
      const lonPct = (p.lon - bbox.minLon) / (bbox.maxLon - bbox.minLon);
      
      const row = Math.floor(latPct * (elevationGrid.resolution - 1));
      const col = Math.floor(lonPct * (elevationGrid.resolution - 1));
      const idx = row * elevationGrid.resolution + col;
      
      if (idx >= 0 && idx < elevationGrid.data.length) {
        y = elevationGrid.data[idx];
      }
    }

    return new THREE.Vector3(cart.x, y + 2, -cart.y);
  });

  const validPoints = curvePoints.filter(p => !isNaN(p.x));
  if (validPoints.length < 2) return new THREE.BufferGeometry();

  const curve = new THREE.CatmullRomCurve3(validPoints);
  return new THREE.TubeGeometry(curve, validPoints.length * 2, 3, 8, false);
}
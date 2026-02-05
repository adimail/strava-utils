import * as THREE from "three";
import type { GeoPoint, ProjectionSystem } from "../projection/coordinateTransform";

/**
 * Projects a GPX route so it perfectly "drapes" over the terrain surface
 */
export function projectRouteToTerrain(
  points: GeoPoint[],
  projection: ProjectionSystem,
  elevationGrid: { data: Float32Array, resolution: number } | null,
  bbox: any,
  exaggeration: number
): THREE.BufferGeometry {
  
  const curvePoints: THREE.Vector3[] = points.map(p => {
    const cart = projection.toCartesian(p);
    let y = cart.z; // Fallback to GPS elevation

    // DRAPING LOGIC: 
    // If terrain data is available, sample the grid to find the exact surface height
    if (elevationGrid && bbox) {
      const latPct = 1 - (p.lat - bbox.minLat) / (bbox.maxLat - bbox.minLat);
      const lonPct = (p.lon - bbox.minLon) / (bbox.maxLon - bbox.minLon);
      
      const row = Math.floor(latPct * (elevationGrid.resolution - 1));
      const col = Math.floor(lonPct * (elevationGrid.resolution - 1));
      const idx = row * elevationGrid.resolution + col;
      
      if (idx >= 0 && idx < elevationGrid.data.length) {
        y = elevationGrid.data[idx] * exaggeration;
      }
    }

    return new THREE.Vector3(cart.x, y + 1.5, -cart.y); // +1.5m offset to sit on top
  });

  const validPoints = curvePoints.filter(p => !isNaN(p.x));
  if (validPoints.length < 2) return new THREE.BufferGeometry();

  const curve = new THREE.CatmullRomCurve3(validPoints);
  return new THREE.TubeGeometry(curve, validPoints.length * 2, 3, 8, false);
}
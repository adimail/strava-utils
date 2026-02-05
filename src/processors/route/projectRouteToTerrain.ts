import * as THREE from "three";
import type { GeoPoint, ProjectionSystem } from "../projection/coordinateTransform";

/**
 * FIXED VERSION: Projects route to terrain using Cartesian spatial lookup
 * instead of UV mapping based on lat/lon percentages
 */
export function projectRouteToTerrain(
  points: GeoPoint[],
  projection: ProjectionSystem,
  elevationGrid: { data: Float32Array, resolution: number } | null,
  bbox: any
): THREE.BufferGeometry {
  
  if (!elevationGrid || !bbox) {
    // Fallback: just use GPS elevation
    const curvePoints = points.map(p => {
      const cart = projection.toCartesian(p);
      return new THREE.Vector3(cart.x, cart.z, -cart.y);
    });
    
    const validPoints = curvePoints.filter(p => !isNaN(p.x));
    if (validPoints.length < 2) return new THREE.BufferGeometry();
    
    const curve = new THREE.CatmullRomCurve3(validPoints);
    return new THREE.TubeGeometry(curve, validPoints.length * 2, 3, 8, false);
  }

  // Calculate grid parameters (must match terrain generation)
  const topLeft = projection.toCartesian({ lat: bbox.maxLat, lon: bbox.minLon });
  const topRight = projection.toCartesian({ lat: bbox.maxLat, lon: bbox.maxLon });
  const bottomLeft = projection.toCartesian({ lat: bbox.minLat, lon: bbox.minLon });
  
  const widthMeters = Math.abs(topRight.x - topLeft.x);
  const heightMeters = Math.abs(bottomLeft.y - topLeft.y);
  
  const gridOriginX = topLeft.x;
  const gridOriginZ = -topLeft.y;
  
  const stepX = widthMeters / (elevationGrid.resolution - 1);
  const stepZ = heightMeters / (elevationGrid.resolution - 1);

  const curvePoints: THREE.Vector3[] = points.map(p => {
    const cart = projection.toCartesian(p);
    const sceneX = cart.x;
    const sceneZ = -cart.y;
    
    // Find grid position in Cartesian space
    // Calculate which grid cell this point falls into
    const gridX = (sceneX - gridOriginX) / stepX;
    const gridZ = (sceneZ - gridOriginZ) / stepZ;
    
    // Clamp to grid bounds
    const col = Math.max(0, Math.min(elevationGrid.resolution - 1, gridX));
    const row = Math.max(0, Math.min(elevationGrid.resolution - 1, gridZ));
    
    // Bilinear interpolation
    const col0 = Math.floor(col);
    const col1 = Math.min(col0 + 1, elevationGrid.resolution - 1);
    const row0 = Math.floor(row);
    const row1 = Math.min(row0 + 1, elevationGrid.resolution - 1);
    
    const tx = col - col0;
    const ty = row - row0;
    
    const h00 = elevationGrid.data[row0 * elevationGrid.resolution + col0];
    const h10 = elevationGrid.data[row0 * elevationGrid.resolution + col1];
    const h01 = elevationGrid.data[row1 * elevationGrid.resolution + col0];
    const h11 = elevationGrid.data[row1 * elevationGrid.resolution + col1];
    
    const interpolatedHeight = 
      (1 - tx) * (1 - ty) * h00 +
      tx * (1 - ty) * h10 +
      (1 - tx) * ty * h01 +
      tx * ty * h11;

    return new THREE.Vector3(sceneX, interpolatedHeight + 2, sceneZ);
  });

  const validPoints = curvePoints.filter(p => !isNaN(p.x));
  if (validPoints.length < 2) return new THREE.BufferGeometry();

  const curve = new THREE.CatmullRomCurve3(validPoints);
  return new THREE.TubeGeometry(curve, validPoints.length * 2, 3, 8, false);
}
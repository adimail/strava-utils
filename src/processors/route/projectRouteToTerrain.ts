import * as THREE from "three";
import type { GeoPoint, ProjectionSystem } from "../projection/coordinateTransform";

export function projectRouteToTerrain(
  points: GeoPoint[],
  projection: ProjectionSystem,
  offset: number = 3 // Slightly higher offset to prevent Z-fighting with terrain
): THREE.BufferGeometry {
  
  const curvePoints: THREE.Vector3[] = points.map(p => {
    const cart = projection.toCartesian(p);
    
    // MAPPING LOGIC:
    // cart.x (Easting)  -> ThreeJS X
    // cart.z (Elevation)-> ThreeJS Y
    // cart.y (Northing) -> ThreeJS -Z
    return new THREE.Vector3(
      cart.x, 
      cart.z + offset, 
      -cart.y 
    );
  });

  // Filter out any invalid points
  const validPoints = curvePoints.filter(p => !isNaN(p.x) && !isNaN(p.y) && !isNaN(p.z));
  
  if (validPoints.length < 2) {
    return new THREE.BufferGeometry();
  }

  const curve = new THREE.CatmullRomCurve3(validPoints);
  // Radius 5, 8 tubular segments
  const geometry = new THREE.TubeGeometry(curve, validPoints.length * 2, 5, 8, false);
  
  return geometry;
}
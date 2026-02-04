import * as THREE from "three";
import type { GeoPoint, ProjectionSystem } from "../projection/coordinateTransform";

export function projectRouteToTerrain(
  points: GeoPoint[],
  projection: ProjectionSystem,
  offset: number = 2 // Lift route 2m above terrain to prevent z-fighting
): THREE.BufferGeometry {
  
  const curvePoints: THREE.Vector3[] = points.map(p => {
    const cart = projection.toCartesian(p);
    // Note: In our coordinate system, Y is "Up" in ThreeJS, but Z was "Up" in Projection.
    // However, our ProjectionSystem returns {x,y,z}.
    // But our Terrain is rotated XZ. 
    // Let's standardise: ThreeJS Scene = Y-Up.
    // Projection X -> Scene X
    // Projection Y -> Scene Z (North)
    // Projection Z -> Scene Y (Up)
    
    // We actually need to map Cartesian Y (Latitude/North) to ThreeJS -Z 
    // And Cartesian X (Longitude/East) to ThreeJS X
    
    // Let's correct the projection system usage:
    // Standard map projection: X=East, Y=North.
    // ThreeJS: X=Right, Y=Up, Z=Forward(South).
    
    return new THREE.Vector3(cart.x, cart.z + offset, -cart.y);
  });

  // Create a smooth curve
  const curve = new THREE.CatmullRomCurve3(curvePoints);
  
  // Create tube geometry around the curve
  const geometry = new THREE.TubeGeometry(curve, points.length * 2, 5, 8, false);
  
  return geometry;
}
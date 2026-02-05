import * as THREE from "three";

export interface TerrainOptions {
  width: number; // meters (projected)
  height: number; // meters (projected)
  resolution: number; 
  exaggeration: number;
}

export function generateTerrainGeometry(
  heightMap: Float32Array | null,
  options: TerrainOptions
): THREE.BufferGeometry {
  const { width, height, resolution, exaggeration } = options;
  
  // PlaneGeometry is created in the XY plane centered at 0,0,0
  const geometry = new THREE.PlaneGeometry(width, height, resolution - 1, resolution - 1);
  
  // Rotate -90 on X so it lies on the XZ plane.
  // After rotation:
  // Original X remains X (East-West)
  // Original Y becomes -Z (North-South)
  // Original Z (0) becomes Y (Up)
  geometry.rotateX(-Math.PI / 2);

  const posAttribute = geometry.attributes.position;
  
  // If we have a heightmap, apply it. Otherwise, set to 0.
  for (let i = 0; i < posAttribute.count; i++) {
    const h = heightMap ? heightMap[i] : 0;
    posAttribute.setY(i, h * exaggeration);
  }

  geometry.computeVertexNormals();
  return geometry;
}
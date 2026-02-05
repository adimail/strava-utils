import * as THREE from "three";

export interface TerrainOptions {
  width: number; // meters
  height: number; // meters
  resolution: number; // segments
  exaggeration: number;
}

export function generateTerrainGeometry(
  heightMap: Float32Array | null,
  options: TerrainOptions
): THREE.BufferGeometry {
  const { width, height, resolution, exaggeration } = options;
  
  // Create base plane
  // Width = X, Height = Y (in 2D plane creation), but maps to Z in 3D
  const geometry = new THREE.PlaneGeometry(width, height, resolution - 1, resolution - 1);
  
  // Rotate to lie flat (XZ plane)
  // PlaneGeometry is created in XY plane. 
  // Rotating -90deg (-Pi/2) around X puts it in XZ plane facing up (Y).
  geometry.rotateX(-Math.PI / 2);

  // Apply height displacement
  const posAttribute = geometry.attributes.position;
  
  if (heightMap && heightMap.length === posAttribute.count) {
    for (let i = 0; i < posAttribute.count; i++) {
      // After rotation:
      // Original Z became Y (Up)
      // Original Y became -Z (North)
      
      // The heightMap usually corresponds to the grid row-by-row.
      // PlaneGeometry vertices are ordered row-by-row from top-left.
      
      const currentHeight = heightMap[i];
      
      // We modify the 'Y' component of the vertex, which is index 1 in the stride
      // Stride is 3 (x, y, z)
      // setY(i, val) handles the stride automatically
      posAttribute.setY(i, currentHeight * exaggeration);
    }
  } else {
    // Fallback: Simple noise if no data
    for (let i = 0; i < posAttribute.count; i++) {
        const x = posAttribute.getX(i);
        const z = posAttribute.getZ(i);
        // Simple wave pattern to prove rendering works
        const y = Math.sin(x / 200) * Math.cos(z / 200) * 50 * exaggeration;
        posAttribute.setY(i, y);
    }
  }

  geometry.computeVertexNormals();
  
  return geometry;
}

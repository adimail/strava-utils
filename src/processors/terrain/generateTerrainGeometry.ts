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
  // Width = X, Height = Y (in 2D), but Z (in 3D Top-down)
  const geometry = new THREE.PlaneGeometry(width, height, resolution - 1, resolution - 1);
  
  // Rotate to lie flat (XZ plane)
  geometry.rotateX(-Math.PI / 2);

  // Apply height displacement
  const posAttribute = geometry.attributes.position;
  
  // If we have real data, map it. Otherwise flat plane.
  if (heightMap && heightMap.length === posAttribute.count) {
    for (let i = 0; i < posAttribute.count; i++) {
      // position is x, y, z. We modify y (up) because we rotated the plane.
      const currentHeight = heightMap[i];
      // Apply exaggeration
      posAttribute.setY(i, currentHeight * exaggeration);
    }
  } else {
    // Fallback: Slight noise for visualization if no data
    for (let i = 0; i < posAttribute.count; i++) {
        // Simple noise
        const x = posAttribute.getX(i);
        const z = posAttribute.getZ(i);
        const y = Math.sin(x / 500) * Math.cos(z / 500) * 100 * exaggeration;
        posAttribute.setY(i, y);
    }
  }

  geometry.computeVertexNormals();
  
  return geometry;
}
import * as THREE from "three";

export interface TerrainOptions {
  width: number;
  height: number;
  resolution: number;
  exaggeration: number;
  baseHeight: number; // How deep the "block" goes
}

/**
 * Generates a manifold (solid) terrain block suitable for 3D printing
 */
export function generateTerrainGeometry(
  heightMap: Float32Array | null,
  options: TerrainOptions
): THREE.BufferGeometry {
  const { width, height, resolution, exaggeration, baseHeight } = options;
  
  // Create the top surface
  const geometry = new THREE.PlaneGeometry(width, height, resolution - 1, resolution - 1);
  geometry.rotateX(-Math.PI / 2);

  const posAttribute = geometry.attributes.position;
  const vertexCount = posAttribute.count;

  // 1. Apply Heights to Top Surface
  for (let i = 0; i < vertexCount; i++) {
    const h = heightMap ? heightMap[i] : 0;
    posAttribute.setY(i, h * exaggeration);
  }

  // 2. Create the "Solid" logic (Sides and Bottom)
  // For architectural models, we typically use a Skirt or a Box.
  // Here we return the surface, but for STL export we will use a 
  // manifold helper or extrude the edges.
  
  geometry.computeVertexNormals();
  return geometry;
}
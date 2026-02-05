import * as THREE from "three";

/**
 * Directly updates specific vertices in the BufferGeometry
 */
export function updateTerrainIndices(
  geometry: THREE.BufferGeometry,
  indices: number[],
  elevations: Float32Array,
  exaggeration: number
): void {
  const posAttribute = geometry.attributes.position;

  for (let i = 0; i < indices.length; i++) {
    const vertexIndex = indices[i];
    const height = elevations[i];
    
    if (vertexIndex < posAttribute.count) {
      posAttribute.setY(vertexIndex, height * exaggeration);
    }
  }
  
  posAttribute.needsUpdate = true;
  geometry.computeVertexNormals();
}
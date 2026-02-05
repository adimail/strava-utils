import * as THREE from "three";

export interface RegionBounds {
  startRow: number;
  endRow: number;
  resolution: number;
}

export function updateTerrainRegion(
  geometry: THREE.BufferGeometry,
  elevationData: Float32Array,
  regionBounds: RegionBounds,
  exaggeration: number
): void {
  const posAttribute = geometry.attributes.position;
  const { startRow, endRow, resolution } = regionBounds;
  
  for (let row = startRow; row < endRow; row++) {
    for (let col = 0; col < resolution; col++) {
      // Vertex index in the Three.js BufferAttribute
      const vertexIndex = row * resolution + col;
      // Index within the incoming batch chunk
      const dataIndex = (row - startRow) * resolution + col;
      
      if (vertexIndex < posAttribute.count && dataIndex < elevationData.length) {
        const rawHeight = elevationData[dataIndex];
        posAttribute.setY(vertexIndex, rawHeight * exaggeration);
      }
    }
  }
  
  posAttribute.needsUpdate = true;
  // Note: Only compute normals if we have a significant portion loaded 
  // or at the end of the batch to save performance.
  geometry.computeVertexNormals();
}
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
      const vertexIndex = row * resolution + col;
      const dataIndex = (row - startRow) * resolution + col;
      
      if (dataIndex < elevationData.length && vertexIndex < posAttribute.count) {
        const height = elevationData[dataIndex] * exaggeration;
        posAttribute.setY(vertexIndex, height);
      }
    }
  }
  
  posAttribute.needsUpdate = true;
  geometry.computeVertexNormals();
}
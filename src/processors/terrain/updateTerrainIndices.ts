import * as THREE from "three";

export function updateTerrainIndices(
  geometry: THREE.BufferGeometry,
  indices: number[],
  elevations: Float32Array,
  minElevation: number,
  baseThickness: number,
  verticalExaggeration: number,
): void {
  const pos = geometry.attributes.position;
  const bottomOffset = pos.count / 2;
  const floorY = minElevation - baseThickness;

  for (let i = 0; i < indices.length; i++) {
    const idx = indices[i];
    const rawH = elevations[i];
    const h = minElevation + (rawH - minElevation) * verticalExaggeration;
    pos.setY(idx, h);
  }

  for (let i = 0; i < bottomOffset; i++) {
    pos.setY(bottomOffset + i, floorY);
  }

  pos.needsUpdate = true;
  geometry.computeVertexNormals();
}


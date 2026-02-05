import * as THREE from "three";

export interface TerrainOptions {
  width: number;
  height: number;
  resolution: number;
  baseThickness: number;
  minElevation: number;
}

export function generateTerrainGeometry(
  heightMap: Float32Array | null,
  options: TerrainOptions
): THREE.BufferGeometry {
  const { width, height, resolution, baseThickness, minElevation } = options;
  const res = resolution;
  const floorY = (minElevation === Infinity ? 0 : minElevation) - baseThickness;

  const vertices: number[] = [];
  const indices: number[] = [];

  for (let row = 0; row < res; row++) {
    for (let col = 0; col < res; col++) {
      const x = (col / (res - 1) - 0.5) * width;
      const z = (row / (res - 1) - 0.5) * height;
      const h = heightMap ? heightMap[row * res + col] : (minElevation === Infinity ? 0 : minElevation);
      vertices.push(x, h, z);
    }
  }

  const bottomOffset = vertices.length / 3;
  for (let row = 0; row < res; row++) {
    for (let col = 0; col < res; col++) {
      const x = (col / (res - 1) - 0.5) * width;
      const z = (row / (res - 1) - 0.5) * height;
      vertices.push(x, floorY, z);
    }
  }

  for (let row = 0; row < res - 1; row++) {
    for (let col = 0; col < res - 1; col++) {
      const a = row * res + col;
      const b = (row + 1) * res + col;
      const c = (row + 1) * res + (col + 1);
      const d = row * res + (col + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  for (let row = 0; row < res - 1; row++) {
    for (let col = 0; col < res - 1; col++) {
      const a = bottomOffset + row * res + col;
      const b = bottomOffset + (row + 1) * res + col;
      const c = bottomOffset + (row + 1) * res + (col + 1);
      const d = bottomOffset + row * res + (col + 1);
      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }

  const addSide = (idx1: number[], idx2: number[]) => {
    for (let i = 0; i < idx1.length - 1; i++) {
      const a = idx1[i];
      const b = idx1[i + 1];
      const c = idx2[i + 1];
      const d = idx2[i];
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  };

  const topNorth = [], botNorth = [];
  const topSouth = [], botSouth = [];
  const topEast = [], botEast = [];
  const topWest = [], botWest = [];

  for (let i = 0; i < res; i++) {
    topNorth.push(i);
    botNorth.push(bottomOffset + i);
    topSouth.push((res - 1) * res + i);
    botSouth.push(bottomOffset + (res - 1) * res + i);
    topWest.push(i * res);
    botWest.push(bottomOffset + i * res);
    topEast.push(i * res + (res - 1));
    botEast.push(bottomOffset + i * res + (res - 1));
  }

  addSide(topNorth, botNorth);
  addSide(botSouth, topSouth);
  addSide(botWest, topWest);
  addSide(topEast, botEast);

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}
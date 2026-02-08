import * as THREE from "three";
import { ProjectionSystem } from "../projection/coordinateTransform";
import { BoundingBox } from "../gpx/computeBoundingBox";

export interface TerrainOptions {
  resolution: number;
  baseThickness: number;
  minElevation: number;
  verticalExaggeration: number;
}

/**
 * FIXED VERSION: Generates terrain grid in CARTESIAN space (meters)
 * This ensures geographic accuracy - each grid point represents an exact
 * location in meters, not evenly-spaced lat/lon which distorts under projection.
 */
export function generateTerrainGeometry(
  heightMap: Float32Array | null,
  projection: ProjectionSystem,
  bbox: BoundingBox,
  options: TerrainOptions,
): THREE.BufferGeometry {
  const { resolution, baseThickness, minElevation, verticalExaggeration } =
    options;
  const res = resolution;
  const floorY = (minElevation === Infinity ? 0 : minElevation) - baseThickness;

  // Convert bbox corners to Cartesian to get actual meter dimensions
  const topLeft = projection.toCartesian({
    lat: bbox.maxLat,
    lon: bbox.minLon,
  });
  const topRight = projection.toCartesian({
    lat: bbox.maxLat,
    lon: bbox.maxLon,
  });
  const bottomLeft = projection.toCartesian({
    lat: bbox.minLat,
    lon: bbox.minLon,
  });
  const bottomRight = projection.toCartesian({
    lat: bbox.minLat,
    lon: bbox.maxLon,
  });

  // Calculate actual width and height in meters
  const widthMeters = Math.abs(topRight.x - topLeft.x);
  const heightMeters = Math.abs(bottomLeft.y - topLeft.y);

  // Grid origin (top-left corner in scene space)
  const gridOriginX = topLeft.x;
  const gridOriginZ = -topLeft.y; // Note: Z is negated

  // Step size in meters (Cartesian space)
  const stepX = widthMeters / (res - 1);
  const stepZ = heightMeters / (res - 1);

  const vertices: number[] = [];
  const indices: number[] = [];

  // Generate TOP surface - evenly spaced in CARTESIAN/METER space
  for (let row = 0; row < res; row++) {
    for (let col = 0; col < res; col++) {
      // Position in scene space (meters from origin)
      const x = gridOriginX + col * stepX;
      const z = gridOriginZ + row * stepZ;

      // Get height from heightmap (if available)
      const rawH = heightMap
        ? heightMap[row * res + col]
        : minElevation === Infinity
          ? 0
          : minElevation;
      const h = minElevation + (rawH - minElevation) * verticalExaggeration;

      vertices.push(x, h, z);
    }
  }

  // Generate BOTTOM surface (base plate)
  for (let row = 0; row < res; row++) {
    for (let col = 0; col < res; col++) {
      const x = gridOriginX + col * stepX;
      const z = gridOriginZ + row * stepZ;
      vertices.push(x, floorY, z);
    }
  }

  const bottomOffset = res * res;

  // Top surface triangles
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

  // Bottom surface triangles (reversed winding)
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

  // Helper to add side faces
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

  // Build side edge indices
  const topNorth = [],
    botNorth = [];
  const topSouth = [],
    botSouth = [];
  const topEast = [],
    botEast = [];
  const topWest = [],
    botWest = [];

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
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(vertices, 3),
  );
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  return geometry;
}


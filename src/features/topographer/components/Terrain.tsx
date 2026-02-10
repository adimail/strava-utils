import { useTopographerStore } from "../store/useTopographerStore";
import { useMemo, useRef } from "react";
import * as THREE from "three";

export function TopographerTerrain() {
  const meshRef = useRef<THREE.Mesh>(null);
  const { elevationData, metadata, settings } = useTopographerStore();

  const geometry = useMemo(() => {
    if (!elevationData || !metadata) return null;

    const { width, height } = metadata.dimensions;
    const { resolution, exaggeration, verticalExaggeration } = settings;
    const minElevation = metadata.stats.minEle;

    const geo = new THREE.BufferGeometry();
    const vertices: number[] = [];
    const indices: number[] = [];

    const stepX = width / (resolution - 1);
    const stepZ = height / (resolution - 1);
    const gridOriginX = -width / 2;
    const gridOriginZ = height / 2; // Three.js Z is positive towards viewer, but map coords usually -Z
    // Actually, let's align with standard Three.js plane: X right, -Z forward (North)
    // If we assume the data comes in row-major order from top-left (North-West):

    const floorY = minElevation - exaggeration;

    // 1. Generate Vertices (Top Surface & Bottom Base)
    for (let i = 0; i < resolution * resolution; i++) {
      const row = Math.floor(i / resolution);
      const col = i % resolution;

      const x = gridOriginX + col * stepX;
      const z = -(gridOriginZ - row * stepZ); // Flip Z to match standard 3D orientation

      const rawEle = elevationData[i] || minElevation;
      const y = minElevation + (rawEle - minElevation) * verticalExaggeration;

      // Top Vertex
      vertices.push(x, y, z);
    }

    // Bottom Vertices
    for (let i = 0; i < resolution * resolution; i++) {
      const row = Math.floor(i / resolution);
      const col = i % resolution;
      const x = gridOriginX + col * stepX;
      const z = -(gridOriginZ - row * stepZ);
      vertices.push(x, floorY, z);
    }

    // 2. Generate Indices
    const bottomOffset = resolution * resolution;

    // Top surface triangles
    for (let row = 0; row < resolution - 1; row++) {
      for (let col = 0; col < resolution - 1; col++) {
        const a = row * resolution + col;
        const b = (row + 1) * resolution + col;
        const c = (row + 1) * resolution + (col + 1);
        const d = row * resolution + (col + 1);
        indices.push(a, b, d);
        indices.push(b, c, d);
      }
    }

    // Bottom surface triangles (reversed winding)
    for (let row = 0; row < resolution - 1; row++) {
      for (let col = 0; col < resolution - 1; col++) {
        const a = bottomOffset + row * resolution + col;
        const b = bottomOffset + (row + 1) * resolution + col;
        const c = bottomOffset + (row + 1) * resolution + (col + 1);
        const d = bottomOffset + row * resolution + (col + 1);
        indices.push(a, d, b);
        indices.push(b, d, c);
      }
    }

    // Sides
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

    const topNorth = [],
      botNorth = [];
    const topSouth = [],
      botSouth = [];
    const topEast = [],
      botEast = [];
    const topWest = [],
      botWest = [];

    for (let i = 0; i < resolution; i++) {
      topNorth.push(i);
      botNorth.push(bottomOffset + i);
      topSouth.push((resolution - 1) * resolution + i);
      botSouth.push(bottomOffset + (resolution - 1) * resolution + i);
      topWest.push(i * resolution);
      botWest.push(bottomOffset + i * resolution);
      topEast.push(i * resolution + (resolution - 1));
      botEast.push(bottomOffset + i * resolution + (resolution - 1));
    }

    addSide(topNorth, botNorth);
    addSide(botSouth, topSouth);
    addSide(botWest, topWest);
    addSide(topEast, botEast);

    geo.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();

    return geo;
  }, [
    elevationData,
    metadata,
    settings.resolution,
    settings.exaggeration,
    settings.verticalExaggeration,
  ]);

  if (!geometry) return null;

  return (
    <mesh ref={meshRef} geometry={geometry} receiveShadow castShadow>
      <meshStandardMaterial
        color={0x333333}
        roughness={0.8}
        metalness={0.2}
        flatShading
        side={THREE.DoubleSide}
      />
    </mesh>
  );
}

import { useTopographerStore } from "@/store/useTopographerStore";
import { useMemo, useRef } from "react";
import * as THREE from "three";

export function TopographerTerrain() {
  const meshRef = useRef<THREE.Mesh>(null);
  const { elevationData, metadata, settings, visualScale } =
    useTopographerStore();

  const geometry = useMemo(() => {
    if (!elevationData || !metadata) return null;

    const width = metadata.dimensions.width * visualScale;
    const height = metadata.dimensions.height * visualScale;
    const { resolution, exaggeration, verticalExaggeration } = settings;
    const minElevation = metadata.stats.minEle;

    const geo = new THREE.BufferGeometry();
    const vertices: number[] = [];
    const indices: number[] = [];

    const stepX = width / (resolution - 1);
    const stepZ = height / (resolution - 1);
    const gridOriginX = -width / 2;
    const gridOriginZ = height / 2;

    const floorY = (minElevation - exaggeration) * visualScale;

    for (let i = 0; i < resolution * resolution; i++) {
      const row = Math.floor(i / resolution);
      const col = i % resolution;

      const x = gridOriginX + col * stepX;
      const z = -(gridOriginZ - row * stepZ);

      const rawEle = elevationData[i] || minElevation;
      const y =
        (minElevation + (rawEle - minElevation) * verticalExaggeration) *
        visualScale;

      vertices.push(x, y, z);
    }

    for (let i = 0; i < resolution * resolution; i++) {
      const row = Math.floor(i / resolution);
      const col = i % resolution;
      const x = gridOriginX + col * stepX;
      const z = -(gridOriginZ - row * stepZ);
      vertices.push(x, floorY, z);
    }

    const bottomOffset = resolution * resolution;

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
    visualScale,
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

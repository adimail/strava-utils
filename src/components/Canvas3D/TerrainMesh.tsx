import * as THREE from "three";
import { useAppStore } from "@/store/useAppStore";
import { useMemo, useEffect, useRef } from "react";

export function TerrainMesh() {
  const meshRef = useRef<THREE.Mesh>(null!);
  const {
    terrainGeometry,
    elevationGrid,
    minElevation,
    settings,
    isTerrainReady,
  } = useAppStore();

  const material = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: 0x333333,
        roughness: 0.8,
        metalness: 0.2,
        flatShading: true,
        side: THREE.DoubleSide,
      }),
    [],
  );

  useEffect(() => {
    if (
      !meshRef.current ||
      !terrainGeometry ||
      !elevationGrid ||
      !isTerrainReady
    )
      return;

    const pos = terrainGeometry.attributes.position as THREE.BufferAttribute;
    const topCount = pos.count / 2;
    const floorY = minElevation - settings.exaggeration;

    for (let i = 0; i < topCount; i++) {
      const h =
        minElevation +
        (elevationGrid.data[i] - minElevation) * settings.verticalExaggeration;
      pos.setY(i, h);
      pos.setY(topCount + i, floorY);
    }

    pos.needsUpdate = true;
    terrainGeometry.computeVertexNormals();
  }, [
    settings.verticalExaggeration,
    settings.exaggeration,
    isTerrainReady,
    elevationGrid?.completedChunks,
  ]);

  if (!terrainGeometry || !isTerrainReady) return null;

  return (
    <mesh
      ref={meshRef}
      geometry={terrainGeometry}
      material={material}
      receiveShadow
      castShadow
    />
  );
}

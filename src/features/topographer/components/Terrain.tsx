import { useTopographerStore } from "../store/useTopographerStore";
import { useMemo } from "react";
import * as THREE from "three";

export function TopographerTerrain() {
  const geometry = useTopographerStore((s) => s.terrainGeometry);

  const material = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: 0x555555,
        roughness: 0.7,
        metalness: 0.1,
        flatShading: true,
        side: THREE.DoubleSide,
      }),
    [],
  );

  if (!geometry) return null;

  return <mesh geometry={geometry} material={material} receiveShadow />;
}

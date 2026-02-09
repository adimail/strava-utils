import { useTopographerStore } from "../store/useTopographerStore";
import { useMemo } from "react";
import * as THREE from "three";

export function TopographerRoute() {
  const geometry = useTopographerStore((s) => s.routeGeometry);

  const material = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: 0xfacc15,
        emissiveIntensity: 0.4,
        metalness: 0.6,
        roughness: 0.4,
      }),
    [],
  );

  if (!geometry) return null;

  return <mesh geometry={geometry} material={material} castShadow />;
}

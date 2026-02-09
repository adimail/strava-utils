import { useTopographerStore } from "../store/useTopographerStore";
import * as THREE from "three";
import { useMemo } from "react";

export function TopographerMap() {
  const layers = useTopographerStore((s) => s.mapGeometries);

  const material = useMemo(
    () =>
      new THREE.LineBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.8,
      }),
    [],
  );

  return (
    <group>
      {Object.entries(layers).map(([key, geo]) => (
        <lineSegments key={key} geometry={geo}>
          <primitive object={material} attach="material" />
        </lineSegments>
      ))}
    </group>
  );
}

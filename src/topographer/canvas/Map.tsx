import { useTopographerStore } from "@/store/useTopographerStore";
import { useEffect } from "react";
import * as THREE from "three";
import { MAP_LAYER_COLORS } from "@/lib/constants";

export function TopographerMap() {
  const { trackId, mapGeometries, loadingPhase, setLoadingPhase } =
    useTopographerStore();

  useEffect(() => {
    if (loadingPhase === "MAP" && Object.keys(mapGeometries).length > 0) {
      setLoadingPhase("COMPLETE");
    }
  }, [loadingPhase, mapGeometries, setLoadingPhase, trackId]);

  if (loadingPhase === "TERRAIN" || loadingPhase === "ROUTE") return null;

  return (
    <group>
      {Object.entries(mapGeometries).map(([key, geo]) => (
        <mesh key={key} geometry={geo} castShadow receiveShadow>
          <meshStandardMaterial
            color={MAP_LAYER_COLORS[key] || "#ffffff"}
            roughness={0.8}
            metalness={0.1}
            side={THREE.DoubleSide}
          />
        </mesh>
      ))}
    </group>
  );
}

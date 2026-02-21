import { useTopographerStore } from "@/store/useTopographerStore";
import { useEffect } from "react";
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
        <lineSegments key={key}>
          <primitive object={geo} attach="geometry" />
          <lineBasicMaterial
            color={MAP_LAYER_COLORS[key] || "#ffffff"}
            transparent
            opacity={0.8}
            depthWrite={false}
            depthTest={true}
          />
        </lineSegments>
      ))}
    </group>
  );
}

import { useTopographerStore } from "@/store/useTopographerStore";
import { useEffect, useState, useRef } from "react";
import { ANIMATION_CONFIG, MAP_LAYER_COLORS } from "@/lib/constants";

export function TopographerMap() {
  const { trackId, mapGeometries, loadingPhase, setLoadingPhase } =
    useTopographerStore();
  const [mapProgress, setMapProgress] = useState(0);
  const animationFinishedRef = useRef(false);

  useEffect(() => {
    animationFinishedRef.current = false;
    setMapProgress(0);
  }, [trackId]);

  useEffect(() => {
    if (
      loadingPhase === "MAP" &&
      Object.keys(mapGeometries).length > 0 &&
      !animationFinishedRef.current
    ) {
      let start: number | null = null;
      const duration = ANIMATION_CONFIG.mapDuration;
      const animate = (time: number) => {
        if (!start) start = time;
        const progress = Math.min((time - start) / duration, 1);
        setMapProgress(progress);
        if (progress < 1) {
          requestAnimationFrame(animate);
        } else {
          animationFinishedRef.current = true;
          setLoadingPhase("COMPLETE");
        }
      };
      requestAnimationFrame(animate);
    }
  }, [loadingPhase, mapGeometries, setLoadingPhase, trackId]);

  if (loadingPhase === "TERRAIN" || loadingPhase === "ROUTE") return null;

  return (
    <group>
      {Object.entries(mapGeometries).map(([key, geo]) => {
        const count = geo.attributes.position.count;
        const drawLimit = animationFinishedRef.current
          ? count
          : Math.floor(count * mapProgress);

        return (
          <lineSegments key={key}>
            <primitive
              object={geo}
              attach="geometry"
              drawRange={{ start: 0, count: drawLimit }}
            />
            <lineBasicMaterial
              color={MAP_LAYER_COLORS[key] || "#ffffff"}
              transparent
              opacity={0.8}
              depthWrite={false}
              depthTest={true}
            />
          </lineSegments>
        );
      })}
    </group>
  );
}

import { useTopographerStore } from "../store/useTopographerStore";
import { useEffect, useState, useRef } from "react";

export function TopographerMap() {
  const { mapGeometries, loadingPhase, setLoadingPhase } =
    useTopographerStore();
  const [mapProgress, setMapProgress] = useState(0);
  const animationFinishedRef = useRef(false);

  useEffect(() => {
    if (
      loadingPhase === "MAP" &&
      Object.keys(mapGeometries).length > 0 &&
      !animationFinishedRef.current
    ) {
      let start: number | null = null;
      const duration = 9000;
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
  }, [loadingPhase, mapGeometries, setLoadingPhase]);

  if (loadingPhase === "TERRAIN" || loadingPhase === "ROUTE") return null;

  const layerColors: Record<string, string> = {
    roads: "#ffffff",
    water: "#0ea5e9",
    buildings: "#94a3b8",
    landuse: "#2d5a27",
  };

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
              color={layerColors[key] || "#ffffff"}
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

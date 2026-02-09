import { useTopographerStore } from "../store/useTopographerStore";
import * as THREE from "three";

export function TopographerMap() {
  const layers = useTopographerStore((s) => s.mapGeometries);

  const layerColors: Record<string, string> = {
    roads: "#ffffff",
    water: "#0ea5e9",
    buildings: "#94a3b8",
    landuse: "#2d5a27",
  };

  return (
    <group>
      {Object.entries(layers).map(([key, geo]) => {
        if (!geo || geo.attributes.position.count === 0) return null;
        return (
          <lineSegments key={key} geometry={geo}>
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

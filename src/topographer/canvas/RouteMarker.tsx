import * as THREE from "three";
import { useTopographerStore } from "@/store/useTopographerStore";
import { useMemo } from "react";

export function RouteMarker() {
  const {
    routePath,
    hoveredPointIndex,
    elevationData,
    metadata,
    settings,
    loadingPhase,
    visualScale,
  } = useTopographerStore();

  const markerPosition = useMemo(() => {
    if (
      hoveredPointIndex === null ||
      !routePath ||
      !routePath[hoveredPointIndex] ||
      !elevationData ||
      !metadata ||
      loadingPhase === "TERRAIN"
    )
      return null;

    const p = routePath[hoveredPointIndex];
    const { width, height } = metadata.dimensions;
    const { resolution, verticalExaggeration } = settings;
    const minElevation = metadata.stats.minEle;

    const gridX = ((p.x + width / 2) / width) * (resolution - 1);
    const gridY = ((height / 2 - p.y) / height) * (resolution - 1);

    const x0 = Math.max(0, Math.min(resolution - 1, Math.floor(gridX)));
    const y0 = Math.max(0, Math.min(resolution - 1, Math.floor(gridY)));
    const idx = y0 * resolution + x0;

    const rawH = elevationData[idx] || minElevation;
    const y =
      (minElevation + (rawH - minElevation) * verticalExaggeration) *
      visualScale;

    return new THREE.Vector3(
      p.x * visualScale,
      y + 20 * visualScale,
      -p.y * visualScale,
    );
  }, [
    hoveredPointIndex,
    routePath,
    elevationData,
    metadata,
    settings,
    loadingPhase,
    visualScale,
  ]);

  if (!markerPosition) return null;

  return (
    <group position={markerPosition}>
      <mesh>
        <sphereGeometry args={[18, 32, 32]} />
        <meshStandardMaterial
          color={0xffffff}
          emissive={0xffffff}
          emissiveIntensity={20}
          toneMapped={false}
        />
      </mesh>
      <pointLight color={0xffffff} intensity={10000} distance={800} decay={2} />
    </group>
  );
}

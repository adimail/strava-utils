import * as THREE from "three";
import { useAppStore } from "@/store/useAppStore";
import { useMemo } from "react";

export function RouteMarker() {
  const hoveredPointIndex = useAppStore((s) => s.hoveredPointIndex);
  const track = useAppStore((s) => s.track);
  const projection = useAppStore((s) => s.projection);
  const elevationGrid = useAppStore((s) => s.elevationGrid);
  const bbox = useAppStore((s) => s.bbox);
  const minElevation = useAppStore((s) => s.minElevation);
  const { verticalExaggeration } = useAppStore((s) => s.settings);

  const markerPosition = useMemo(() => {
    if (hoveredPointIndex === null || !track || !projection) return null;

    const p = track.points[hoveredPointIndex];
    const cart = projection.toCartesian(p);
    let y = cart.z;

    if (elevationGrid && bbox) {
      const latPct = 1 - (p.lat - bbox.minLat) / (bbox.maxLat - bbox.minLat);
      const lonPct = (p.lon - bbox.minLon) / (bbox.maxLon - bbox.minLon);

      const row = Math.floor(latPct * (elevationGrid.resolution - 1));
      const col = Math.floor(lonPct * (elevationGrid.resolution - 1));
      const idx = row * elevationGrid.resolution + col;

      if (idx >= 0 && idx < elevationGrid.data.length) {
        const rawY = elevationGrid.data[idx];
        y = minElevation + (rawY - minElevation) * verticalExaggeration;
      }
    }

    return new THREE.Vector3(cart.x, y + 20, -cart.y);
  }, [
    hoveredPointIndex,
    track,
    projection,
    elevationGrid,
    bbox,
    minElevation,
    verticalExaggeration,
  ]);

  if (!markerPosition) return null;

  return (
    <group position={markerPosition}>
      <mesh castShadow>
        <sphereGeometry args={[18, 32, 32]} />
        <meshStandardMaterial
          color={0xffffff}
          emissive={0xffffff}
          emissiveIntensity={20}
          toneMapped={false}
        />
      </mesh>
      <pointLight
        color={0xffffff}
        intensity={10000}
        distance={800}
        decay={2}
        castShadow
      />
    </group>
  );
}

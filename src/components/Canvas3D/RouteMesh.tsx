import * as THREE from "three";
import { useAppStore } from "@/store/useAppStore";
import { useMemo, useEffect, useRef } from "react";
import { projectRouteToTerrain } from "@/processors/route/projectRouteToTerrain";

export function RouteMesh() {
  const meshRef = useRef<THREE.Mesh>(null!);
  const { track, projection, elevationGrid, bbox, minElevation, settings } =
    useAppStore();

  const material = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: 0xfde047,
        emissive: 0xca8a04,
        emissiveIntensity: 0.5,
        roughness: 0.4,
        metalness: 0.6,
        side: THREE.DoubleSide,
      }),
    [],
  );

  useEffect(() => {
    if (!track || !projection || !bbox || !elevationGrid || !meshRef.current)
      return;

    const newGeo = projectRouteToTerrain(
      track.points,
      projection,
      elevationGrid,
      bbox,
      minElevation,
      settings.verticalExaggeration,
      settings.routeHeight,
      settings.routeWidth,
    );

    const oldGeo = meshRef.current.geometry;
    meshRef.current.geometry = newGeo;
    if (oldGeo) oldGeo.dispose();
  }, [
    track,
    elevationGrid?.completedChunks,
    settings.verticalExaggeration,
    settings.routeHeight,
    settings.routeWidth,
  ]);

  return <mesh ref={meshRef} material={material} castShadow />;
}

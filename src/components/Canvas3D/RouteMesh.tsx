import * as THREE from "three";
import { useAppStore } from "@/store/useAppStore";
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { projectRouteToTerrain } from "@/processors/route/projectRouteToTerrain";

export function RouteMesh() {
  const meshRef = useRef<THREE.Mesh>(null!);
  const geometry = useAppStore((s) => s.routeGeometry);
  const { track, projection, elevationGrid, bbox, minElevation, settings } =
    useAppStore();

  const animatedExaggeration = useRef(settings.verticalExaggeration);

  const material = useMemo(() => {
    return new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xca8a04,
      emissiveIntensity: 0.5,
      roughness: 0.4,
      metalness: 0.6,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
  }, []);

  useFrame((_, delta) => {
    if (
      !meshRef.current?.geometry ||
      !track ||
      !projection ||
      !bbox ||
      !elevationGrid
    ) {
      return;
    }

    animatedExaggeration.current = THREE.MathUtils.lerp(
      animatedExaggeration.current,
      settings.verticalExaggeration,
      delta * 5,
    );

    const tempGeo = projectRouteToTerrain(
      track.points,
      projection,
      elevationGrid,
      bbox,
      minElevation,
      animatedExaggeration.current,
    );

    const currentGeo = meshRef.current.geometry;
    if (
      tempGeo.attributes.position.count === currentGeo.attributes.position.count
    ) {
      (currentGeo.attributes.position as THREE.BufferAttribute).copy(
        tempGeo.attributes.position as THREE.BufferAttribute,
      );
      (currentGeo.attributes.normal as THREE.BufferAttribute).copy(
        tempGeo.attributes.normal as THREE.BufferAttribute,
      );
      currentGeo.attributes.position.needsUpdate = true;
      currentGeo.attributes.normal.needsUpdate = true;
    }

    tempGeo.dispose();
  });

  if (!geometry) return null;

  return (
    <mesh
      ref={meshRef}
      key={geometry.uuid}
      geometry={geometry}
      material={material}
    />
  );
}

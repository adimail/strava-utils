import * as THREE from "three";
import { useAppStore } from "@/store/useAppStore";
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";

export function TerrainMesh() {
  const geometry = useAppStore((s) => s.terrainGeometry);
  const isTerrainReady = useAppStore((s) => s.isTerrainReady);
  const elevationGrid = useAppStore((s) => s.elevationGrid);
  const minElevation = useAppStore((s) => s.minElevation);
  const settings = useAppStore((s) => s.settings);

  const animatedExaggeration = useRef(settings.verticalExaggeration);
  const animatedBaseThickness = useRef(settings.exaggeration);

  const material = useMemo(() => {
    return new THREE.MeshStandardMaterial({
      color: 0x333333,
      roughness: 0.8,
      metalness: 0.2,
      flatShading: true,
      side: THREE.DoubleSide,
    });
  }, []);

  useFrame((_, delta) => {
    if (!geometry || !elevationGrid || !isTerrainReady) return;

    animatedExaggeration.current = THREE.MathUtils.lerp(
      animatedExaggeration.current,
      settings.verticalExaggeration,
      delta * 5,
    );
    animatedBaseThickness.current = THREE.MathUtils.lerp(
      animatedBaseThickness.current,
      settings.exaggeration,
      delta * 5,
    );

    const pos = geometry.attributes.position as THREE.BufferAttribute;
    const topSurfacePointCount = pos.count / 2;
    const floorY = minElevation - animatedBaseThickness.current;

    for (let i = 0; i < topSurfacePointCount; i++) {
      const rawH = elevationGrid.data[i];
      const h =
        minElevation + (rawH - minElevation) * animatedExaggeration.current;
      pos.setY(i, h);
      pos.setY(topSurfacePointCount + i, floorY);
    }

    pos.needsUpdate = true;
    geometry.computeVertexNormals();
  });

  if (!geometry || !isTerrainReady) return null;

  return (
    <mesh
      key={geometry.uuid}
      geometry={geometry}
      material={material}
      receiveShadow
      castShadow
    />
  );
}


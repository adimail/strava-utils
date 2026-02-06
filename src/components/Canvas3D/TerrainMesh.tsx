import * as THREE from "three";
import { useAppStore } from "@/store/useAppStore";
import { useMemo } from "react";

export function TerrainMesh() {
    const geometry = useAppStore((s) => s.terrainGeometry);
    const isTerrainReady = useAppStore((s) => s.isTerrainReady);

    const material = useMemo(() => {
        return new THREE.MeshStandardMaterial({
            color: 0x333333,
            roughness: 0.8,
            metalness: 0.2,
            flatShading: true,
            side: THREE.DoubleSide
        });
    }, []);

    // No placeholder rendering: Return null until the first chunk is ready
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
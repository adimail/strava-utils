import * as THREE from "three";
import { useAppStore } from "@/store/useAppStore";
import { useMemo } from "react";

export function TerrainMesh() {
    const geometry = useAppStore((s) => s.terrainGeometry);

    const material = useMemo(() => {
        return new THREE.MeshStandardMaterial({
            color: 0x333333,
            roughness: 0.8,
            metalness: 0.2,
            wireframe: false,
            flatShading: true,
            side: THREE.DoubleSide
        });
    }, []);

    if (!geometry) return null;

    return (
        <mesh
            // Adding a key forces R3F to remount the mesh when the geometry instance changes
            key={geometry.uuid}
            geometry={geometry}
            material={material}
            receiveShadow
            castShadow
        />
    );
}

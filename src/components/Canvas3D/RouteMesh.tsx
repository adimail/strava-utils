import * as THREE from "three";
import { useAppStore } from "@/store/useAppStore";
import { useMemo } from "react";

export function RouteMesh() {
    const geometry = useAppStore((s) => s.routeGeometry);

    const material = useMemo(() => {
        return new THREE.MeshStandardMaterial({
            color: 0xfde047, // Brand Yellow
            emissive: 0xca8a04,
            emissiveIntensity: 0.5,
            roughness: 0.4,
            metalness: 0.6,
        });
    }, []);

    if (!geometry) return null;

    return (
        <mesh
            // Adding a key forces R3F to remount the mesh when the geometry instance changes,
            // preventing internal diffing errors with complex store objects.
            key={geometry.uuid}
            geometry={geometry}
            material={material}
        />
    );
}

import { useThree, useFrame } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import { useAppStore } from "@/store/useAppStore";
import * as THREE from "three";
import { OrbitControls as OrbitControlsImpl } from "three-stdlib";

export function CameraController() {
    const { camera, controls } = useThree();
    const { bbox, isCameraLocked, cameraResetVersion, projection } = useAppStore();
    const initializedRef = useRef(false);

    // Handle Camera Locking
    useEffect(() => {
        if (controls) {
            const orbitControls = controls as unknown as OrbitControlsImpl;
            orbitControls.enabled = !isCameraLocked;
        }
    }, [controls, isCameraLocked]);

    // Handle Auto-Fit and Reset
    useEffect(() => {
        if (!bbox || !projection) return;

        // Convert Geo BBox center to Scene Coordinates
        const centerGeo = { lat: bbox.centerLat, lon: bbox.centerLon };
        const centerCart = projection.toCartesian(centerGeo);

        // Scene Coordinates: X=x, Y=z(up), Z=-y
        // But our projection returns {x, y, z}. 
        // In our scene construction (RouteMesh/TerrainMesh):
        // Terrain is centered at 0,0,0 usually if we configured it that way,
        // OR we need to respect the offset.
        // However, our terrain generation builds geometry around (0,0,0) based on width/height.
        // Let's assume the scene origin (0,0,0) is the center of the terrain.

        const targetPos = new THREE.Vector3(0, 0, 0);

        // Calculate distance needed to see the whole terrain
        // Approximation based on bounding box width
        const width = 1000; // Default fallback
        const distance = width * 1.5;

        const resetCamera = () => {
            camera.position.set(0, distance, distance);
            camera.lookAt(targetPos);

            if (controls) {
                const orbitControls = controls as unknown as OrbitControlsImpl;
                orbitControls.target.copy(targetPos);
                orbitControls.update();
            }
        };

        // Auto-fit on first load or explicit reset
        if (!initializedRef.current || cameraResetVersion > 0) {
            resetCamera();
            initializedRef.current = true;
        }

    }, [bbox, projection, camera, controls, cameraResetVersion]);

    return null;
}

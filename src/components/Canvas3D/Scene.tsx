import { Canvas } from "@react-three/fiber";
import { OrbitControls, Grid } from "@react-three/drei";
import { TerrainMesh } from "./TerrainMesh";
import { RouteMesh } from "./RouteMesh";
import { useAppStore } from "@/store/useAppStore";
import { Suspense } from "react";

export function Scene() {
    const hasGeometry = useAppStore(s => !!s.terrainGeometry);

    return (
        <Canvas shadows camera={{ position: [0, 5000, 5000], fov: 45 }}>
            <color attach="background" args={['#0a0a0a']} />

            <OrbitControls makeDefault />

            <ambientLight intensity={0.5} />
            <directionalLight
                position={[1000, 2000, 1000]}
                intensity={1}
                castShadow
            />

            <Suspense fallback={null}>
                {hasGeometry ? (
                    <group>
                        <TerrainMesh />
                        <RouteMesh />
                    </group>
                ) : (
                    <Grid infiniteGrid fadeDistance={5000} sectionColor="#fde047" cellColor="#333" />
                )}
            </Suspense>
        </Canvas>
    );
}

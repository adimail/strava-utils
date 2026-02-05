import { Canvas } from "@react-three/fiber";
import { OrbitControls, Grid } from "@react-three/drei";
import { TerrainMesh } from "./TerrainMesh";
import { RouteMesh } from "./RouteMesh";
import { useAppStore } from "@/store/useAppStore";
import { Suspense } from "react";

export function Scene() {
    const hasGeometry = useAppStore(s => !!s.terrainGeometry);

    return (
        <Canvas camera={{ position: [0, 80, 800], fov: 45, far: 20000 }}>
            <ambientLight intensity={0.2} />
            <directionalLight position={[50, 100, 50]} intensity={5.0} castShadow />
            <Grid
                position={[0, 0, 0]}
                args={[2000, 2000]}
                sectionSize={50}
                cellSize={5}
                cellColor="#334e68"
                sectionColor="#5f6670"
                fadeDistance={1500} />
            <color attach="background" args={['#0a0a0a']} />

            <OrbitControls
                makeDefault
                maxPolarAngle={Math.PI / 2 - 0.09}
                minDistance={20}
                maxDistance={2000}
                enablePan={true}
            />
        </Canvas>
    );
}

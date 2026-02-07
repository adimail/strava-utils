import { Canvas } from "@react-three/fiber";
import { OrbitControls, Grid } from "@react-three/drei";
import { TerrainMesh } from "./TerrainMesh";
import { RouteMesh } from "./RouteMesh";
import { CameraController } from "./CameraController";
import { RouteMarker } from "./RouteMarker";
import { MapLayers } from "./MapLayers";

export function Scene() {
    return (
        <Canvas
            camera={{ position: [0, 2000, 2000], fov: 45, far: 200000 }}
            shadows
        >
            {/* <CameraController /> */}

            <ambientLight intensity={0.4} />
            <directionalLight
                position={[100, 500, 100]}
                intensity={2.0}
                castShadow
                shadow-mapSize={[2048, 2048]}
            />

            <Grid
                position={[0, -1, 0]}
                args={[5000, 5000]}
                sectionSize={500}
                cellSize={50}
                cellColor="#334e68"
                sectionColor="#5f6670"
                fadeDistance={4000}
            />

            <color attach="background" args={['#0a0a0a']} />

            <TerrainMesh />
            <MapLayers />
            <RouteMesh />
            <RouteMarker />

            <OrbitControls
                makeDefault
                maxPolarAngle={Math.PI / 2 - 0.05}
                minDistance={10}
                maxDistance={10000}
                enableDamping
                dampingFactor={0.05}
            />
        </Canvas>
    );
}
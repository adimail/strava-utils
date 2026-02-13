import { Canvas } from "@react-three/fiber";
import { OrbitControls, Grid } from "@react-three/drei";
import { TopographerTerrain } from "./Terrain";
import { TopographerRoute } from "./Route";
import { TopographerMap } from "./Map";
import { RouteMarker } from "./RouteMarker";
import { TerrainSkeleton } from "./TerrainSkeleton";

export function TopographerScene() {
  return (
    <Canvas camera={{ position: [0, 5000, 5000], fov: 45, far: 50000 }} shadows>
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
        fadeDistance={40000}
      />

      <color attach="background" args={["#0a0a0a"]} />
      <TerrainSkeleton />
      <TopographerTerrain />
      <TopographerMap />
      <TopographerRoute />
      <RouteMarker />

      <OrbitControls
        makeDefault
        minDistance={500}
        maxDistance={20000}
        maxPolarAngle={Math.PI / 2.05}
      />
    </Canvas>
  );
}

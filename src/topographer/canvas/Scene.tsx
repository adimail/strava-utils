import { Canvas } from "@react-three/fiber";
import {
  OrbitControls,
  Grid,
  GizmoHelper,
  GizmoViewport,
} from "@react-three/drei";
import { TopographerTerrain } from "./Terrain";
import { TopographerRoute } from "./Route";
import { TopographerMap } from "./Map";
import { RouteMarker } from "./RouteMarker";
import { TerrainSkeleton } from "./TerrainSkeleton";
import { Labels } from "./Labels";
import { LabelPlacement } from "./LabelPlacement";

export function TopographerScene() {
  return (
    <Canvas
      camera={{ position: [5000, 5000, 5000], fov: 35, far: 100000 }}
      shadows
    >
      <ambientLight intensity={0.5} />
      <directionalLight
        position={[2000, 5000, 2000]}
        intensity={1.5}
        castShadow
        shadow-mapSize={[4096, 4096]}
      />

      <Grid
        position={[0, -2, 0]}
        args={[10000, 10000]}
        sectionSize={1000}
        cellSize={100}
        cellColor="#282828"
        sectionColor="#383838"
        fadeDistance={50000}
        infiniteGrid
      />

      <axesHelper args={[5000]} />

      <color attach="background" args={["#1d1d1d"]} />

      <TerrainSkeleton />
      <TopographerTerrain />
      <TopographerMap />
      <TopographerRoute />
      <RouteMarker />
      <Labels />
      <LabelPlacement />

      <OrbitControls
        makeDefault
        minDistance={100}
        maxDistance={40000}
        maxPolarAngle={Math.PI / 2.05}
      />

      <GizmoHelper alignment="top-right" margin={[80, 80]}>
        <GizmoViewport
          axisColors={["#ff3b3b", "#3bff3b", "#3b3bff"]}
          labelColor="white"
        />
      </GizmoHelper>
    </Canvas>
  );
}

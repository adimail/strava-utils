import { Canvas } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { TopographerTerrain } from "./Terrain";
import { TopographerRoute } from "./Route";
import { TopographerMap } from "./Map";

export function TopographerScene() {
  return (
    <Canvas camera={{ position: [0, 5000, 5000], fov: 45, far: 50000 }} shadows>
      <ambientLight intensity={1.5} />

      <directionalLight
        position={[2000, 8000, 2000]}
        intensity={2.5}
        castShadow
      />

      <color attach="background" args={["#050505"]} />

      <TopographerTerrain />
      <TopographerMap />
      <TopographerRoute />

      <OrbitControls makeDefault />
    </Canvas>
  );
}

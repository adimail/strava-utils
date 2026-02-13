import { useTopographerStore } from "@/store/useTopographerStore";
import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import * as THREE from "three";

export function TerrainSkeleton() {
  const { metadata, loadingPhase, visualScale } = useTopographerStore();
  const meshRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    if (meshRef.current) {
      const material = meshRef.current.material as THREE.MeshStandardMaterial;
      const pulse = Math.sin(clock.getElapsedTime() * 3) * 0.5 + 0.5;
      material.opacity = 0.1 + pulse * 0.2;
      material.emissiveIntensity = 0.1 + pulse * 0.5;
    }
  });

  const isVisible = loadingPhase === "PROCESSING" || loadingPhase === "TERRAIN";

  if (!isVisible || !metadata) return null;

  const width = metadata.dimensions.width * visualScale;
  const height = metadata.dimensions.height * visualScale;

  return (
    <mesh ref={meshRef} rotation-x={-Math.PI / 2} position={[0, 10, 0]}>
      <planeGeometry args={[width, height, 40, 40]} />
      <meshStandardMaterial
        color="#fde047"
        emissive="#fde047"
        wireframe
        transparent
        depthWrite={false}
      />
    </mesh>
  );
}

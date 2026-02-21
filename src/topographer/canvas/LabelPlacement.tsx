import { useRef, useEffect } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { Text3D } from "@react-three/drei";
import { useTopographerStore } from "@/store/useTopographerStore";

export function LabelPlacement() {
  const { placingLabelText, setPlacingLabelText, addLabel, visualScale } =
    useTopographerStore();
  const previewRef = useRef<THREE.Group>(null);
  const { gl, camera, scene } = useThree();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPlacingLabelText(null);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [setPlacingLabelText]);

  useEffect(() => {
    if (!placingLabelText) {
      gl.domElement.style.cursor = "auto";
      return;
    }
    gl.domElement.style.cursor = "crosshair";

    const handlePointerDown = (e: PointerEvent) => {
      if (e.button !== 0 || !previewRef.current) return;
      const rect = gl.domElement.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      const raycaster = new THREE.Raycaster();
      raycaster.setFromCamera(new THREE.Vector2(x, y), camera);
      const terrain = scene.getObjectByName("terrain-mesh");

      if (terrain) {
        const intersects = raycaster.intersectObject(terrain);
        if (intersects.length > 0) {
          const hit = intersects[0];
          let normal = new THREE.Vector3(0, 1, 0);
          if (hit.face) {
            normal = hit.face.normal
              .clone()
              .transformDirection(terrain.matrixWorld)
              .normalize();
          }
          const quaternion = new THREE.Quaternion().setFromUnitVectors(
            new THREE.Vector3(0, 0, 1),
            normal,
          );

          addLabel({
            id: crypto.randomUUID(),
            text: placingLabelText,
            position: [hit.point.x, hit.point.y, hit.point.z],
            rotation: [quaternion.x, quaternion.y, quaternion.z, quaternion.w],
            size: 20,
            height: 15,
            localRotation: 0,
            sink: 5, // Default sink value to ensure immediate ground contact
          });
          setPlacingLabelText(null);
        }
      }
    };

    gl.domElement.addEventListener("pointerdown", handlePointerDown);
    return () =>
      gl.domElement.removeEventListener("pointerdown", handlePointerDown);
  }, [placingLabelText, gl, camera, scene, addLabel, setPlacingLabelText]);

  useFrame(({ pointer }) => {
    if (!placingLabelText || !previewRef.current) return;
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(pointer, camera);
    const terrain = scene.getObjectByName("terrain-mesh");
    if (terrain) {
      const intersects = raycaster.intersectObject(terrain);
      if (intersects.length > 0) {
        const hit = intersects[0];
        previewRef.current.position.copy(hit.point);
        if (hit.face) {
          const normal = hit.face.normal
            .clone()
            .transformDirection(terrain.matrixWorld)
            .normalize();
          const quaternion = new THREE.Quaternion().setFromUnitVectors(
            new THREE.Vector3(0, 0, 1),
            normal,
          );
          previewRef.current.quaternion.copy(quaternion);
        }
        previewRef.current.visible = true;
      } else {
        previewRef.current.visible = false;
      }
    }
  });

  if (!placingLabelText) return null;

  return (
    <group ref={previewRef} visible={false}>
      {/* Visual preview also applies default sink */}
      <group position={[0, 0, -5 * visualScale]}>
        <Text3D
          font="/fonts/Inter_Bold.json"
          size={20 * visualScale}
          height={20 * visualScale}
          curveSegments={12}
          bevelEnabled
          bevelThickness={0.5 * visualScale}
          bevelSize={0.5 * visualScale}
          bevelOffset={0}
          bevelSegments={3}
        >
          {placingLabelText}
          <meshStandardMaterial color="#fde047" transparent opacity={0.6} />
        </Text3D>
      </group>
    </group>
  );
}

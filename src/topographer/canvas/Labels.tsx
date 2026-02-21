import { useRef, useEffect, useState, useCallback } from "react";
import * as THREE from "three";
import { Text3D } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import { useTopographerStore } from "@/store/useTopographerStore";

export function Labels() {
  const { labels, visualScale, activeLabelId, setActiveLabelId } =
    useTopographerStore();

  return (
    <group>
      {labels.map((label) => (
        <LabelMesh
          key={label.id}
          label={label}
          visualScale={visualScale}
          isActive={activeLabelId === label.id}
          onClick={() => setActiveLabelId(label.id)}
        />
      ))}
    </group>
  );
}

function LabelMesh({ label, visualScale, isActive, onClick }: any) {
  const { setLabelGeometry, updateLabel } = useTopographerStore();
  const { camera, scene, gl, controls } = useThree();

  const meshRef = useRef<THREE.Mesh>(null);
  const groupRef = useRef<THREE.Group>(null);
  const [isDragging, setIsDragging] = useState(false);

  // Sync Geometry for Export
  useEffect(() => {
    if (meshRef.current && meshRef.current.geometry) {
      meshRef.current.updateMatrixWorld();
      const geo = meshRef.current.geometry.clone();
      geo.applyMatrix4(meshRef.current.matrixWorld);
      setLabelGeometry(label.id, geo);
    }
  }, [
    label.size,
    label.height,
    label.localRotation,
    label.sink,
    label.text,
    label.position,
    label.rotation,
    visualScale,
    setLabelGeometry,
    label.id,
  ]);

  // Drop logic: Finalize position and update store
  const dropText = useCallback(() => {
    setIsDragging(false);
    if (controls) (controls as any).enabled = true;
    gl.domElement.style.cursor = "auto";

    if (groupRef.current) {
      const pos = groupRef.current.position;
      const quat = groupRef.current.quaternion;
      updateLabel(label.id, {
        position: [pos.x, pos.y, pos.z],
        rotation: [quat.x, quat.y, quat.z, quat.w],
      });
    }
  }, [controls, gl, label.id, updateLabel]);

  // Global Key Listener: Drop text immediately if Ctrl/Cmd is released
  useEffect(() => {
    const handleGlobalKeyUp = (e: KeyboardEvent) => {
      if (isDragging && (e.key === "Control" || e.key === "Meta")) {
        dropText();
      }
    };

    window.addEventListener("keyup", handleGlobalKeyUp);
    return () => window.removeEventListener("keyup", handleGlobalKeyUp);
  }, [isDragging, dropText]);

  const handlePointerDown = (e: any) => {
    if (e.ctrlKey || e.metaKey) {
      e.stopPropagation();
      e.target.setPointerCapture(e.pointerId); // Keep receiving events even if mouse leaves mesh
      setIsDragging(true);
      if (controls) (controls as any).enabled = false;
      gl.domElement.style.cursor = "grabbing";
    } else {
      e.stopPropagation();
      onClick();
    }
  };

  const handlePointerMove = (e: any) => {
    if (!isDragging || !groupRef.current) return;

    // Safety check: if they stopped holding the key without a keyup event (browser focus lost, etc)
    if (!e.ctrlKey && !e.metaKey) {
      dropText();
      return;
    }

    const raycaster = new THREE.Raycaster();
    const terrain = scene.getObjectByName("terrain-mesh");

    const rect = gl.domElement.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    raycaster.setFromCamera(new THREE.Vector2(x, y), camera);

    if (terrain) {
      const intersects = raycaster.intersectObject(terrain);
      if (intersects.length > 0) {
        const hit = intersects[0];
        groupRef.current.position.copy(hit.point);

        if (hit.face) {
          const normal = hit.face.normal
            .clone()
            .transformDirection(terrain.matrixWorld)
            .normalize();

          const quaternion = new THREE.Quaternion().setFromUnitVectors(
            new THREE.Vector3(0, 0, 1),
            normal,
          );
          groupRef.current.quaternion.copy(quaternion);
        }
      }
    }
  };

  const handlePointerUp = (e: any) => {
    if (isDragging) {
      e.stopPropagation();
      e.target.releasePointerCapture(e.pointerId);
      dropText();
    }
  };

  return (
    <group
      ref={groupRef}
      position={label.position}
      quaternion={label.rotation}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerOver={(e) => {
        if (!isDragging && (e.ctrlKey || e.metaKey))
          gl.domElement.style.cursor = "grab";
      }}
      onPointerOut={() => {
        if (!isDragging) gl.domElement.style.cursor = "auto";
      }}
    >
      <group rotation={[0, 0, THREE.MathUtils.degToRad(label.localRotation)]}>
        <group position={[0, 0, -label.sink * visualScale]}>
          <Text3D
            ref={meshRef}
            font="/fonts/Inter_Bold.json"
            size={label.size * visualScale}
            height={(label.height + label.sink) * visualScale}
            curveSegments={12}
            bevelEnabled
            bevelThickness={0.5 * visualScale}
            bevelSize={0.5 * visualScale}
            bevelOffset={0}
            bevelSegments={3}
          >
            {label.text}
            <meshStandardMaterial
              color={isActive ? "#fde047" : "#ffffff"}
              roughness={0.4}
              metalness={0.1}
              emissive={isActive ? "#fde047" : "#000000"}
              emissiveIntensity={isDragging ? 0.8 : 0}
            />
          </Text3D>
        </group>
      </group>
    </group>
  );
}

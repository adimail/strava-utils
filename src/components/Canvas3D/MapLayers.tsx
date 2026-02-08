import { useAppStore } from "@/store/useAppStore";
import { useMapData } from "@/hooks/useMapData";
import { Text } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import * as THREE from "three";

function AnimatedLayer({
  geometry,
  materialProps,
}: {
  geometry: THREE.BufferGeometry;
  materialProps: any;
}) {
  const lineRef = useRef<THREE.LineSegments>(null!);
  const { settings, minElevation } = useAppStore();
  const animatedExaggeration = useRef(settings.verticalExaggeration);

  useFrame((_, delta) => {
    if (
      !lineRef.current ||
      !geometry.attributes.position ||
      !geometry.attributes.rawElevation
    ) {
      return;
    }

    animatedExaggeration.current = THREE.MathUtils.lerp(
      animatedExaggeration.current,
      settings.verticalExaggeration,
      delta * 5,
    );

    const pos = geometry.attributes.position as THREE.BufferAttribute;
    const rawEle = geometry.attributes.rawElevation as THREE.BufferAttribute;
    const offset = geometry.attributes.featureOffset as THREE.BufferAttribute;

    for (let i = 0; i < pos.count; i++) {
      const h_raw = rawEle.getX(i);
      const h_offset = offset.getX(i);
      const y =
        minElevation +
        (h_raw - minElevation) * animatedExaggeration.current +
        h_offset;
      pos.setY(i, y);
    }
    pos.needsUpdate = true;
  });

  return (
    <lineSegments ref={lineRef} geometry={geometry}>
      <lineBasicMaterial {...materialProps} />
    </lineSegments>
  );
}

export function MapLayers() {
  useMapData();

  const {
    mapGeometries,
    mapLabels,
    showMapLayers,
    layerStyles,
    clippingPlanes,
  } = useAppStore();

  const getMaterialProps = (style: { color: string; opacity: number }) => ({
    color: style.color,
    opacity: style.opacity,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
    clippingPlanes: clippingPlanes,
  });

  return (
    <group>
      {mapGeometries.landuse && showMapLayers.landuse && (
        <AnimatedLayer
          geometry={mapGeometries.landuse}
          materialProps={getMaterialProps(layerStyles.landuse)}
        />
      )}
      {mapGeometries.water && showMapLayers.water && (
        <AnimatedLayer
          geometry={mapGeometries.water}
          materialProps={getMaterialProps(layerStyles.water)}
        />
      )}
      {mapGeometries.roads && showMapLayers.roads && (
        <AnimatedLayer
          geometry={mapGeometries.roads}
          materialProps={getMaterialProps(layerStyles.roads)}
        />
      )}
      {mapGeometries.buildings && showMapLayers.buildings && (
        <AnimatedLayer
          geometry={mapGeometries.buildings}
          materialProps={getMaterialProps(layerStyles.buildings)}
        />
      )}
      {mapLabels &&
        mapLabels.length > 0 &&
        showMapLayers.roads &&
        mapLabels.map((label, idx) => (
          <Text
            key={idx}
            position={[label.position.x, label.position.y, label.position.z]}
            fontSize={6}
            color="white"
            anchorX="center"
            anchorY="middle"
            outlineWidth={0.4}
            outlineColor="black"
          >
            {label.text}
          </Text>
        ))}
    </group>
  );
}

import { useAppStore } from "@/store/useAppStore";
import { useMapData } from "@/hooks/useMapData";
import { useEffect } from "react";
import * as THREE from "three";

function StaticLayer({
  geometry,
  materialProps,
}: {
  geometry: THREE.BufferGeometry;
  materialProps: any;
}) {
  const { settings, minElevation } = useAppStore();

  useEffect(() => {
    if (!geometry.attributes.position || !geometry.attributes.rawElevation)
      return;

    const pos = geometry.attributes.position as THREE.BufferAttribute;
    const rawEle = geometry.attributes.rawElevation as THREE.BufferAttribute;
    const offset = geometry.attributes.featureOffset as THREE.BufferAttribute;

    for (let i = 0; i < pos.count; i++) {
      const h =
        minElevation +
        (rawEle.getX(i) - minElevation) * settings.verticalExaggeration +
        offset.getX(i);
      pos.setY(i, h);
    }
    pos.needsUpdate = true;
  }, [settings.verticalExaggeration, geometry]);

  return (
    <lineSegments geometry={geometry}>
      <lineBasicMaterial {...materialProps} />
    </lineSegments>
  );
}

export function MapLayers() {
  useMapData();
  const { mapGeometries, showMapLayers, layerStyles, clippingPlanes } =
    useAppStore();

  const getProps = (style: { color: string; opacity: number }) => ({
    color: style.color,
    opacity: style.opacity,
    transparent: true,
    depthWrite: false,
    clippingPlanes: clippingPlanes,
  });

  return (
    <group>
      {Object.entries(mapGeometries).map(([key, geo]) => {
        const layerKey = key as keyof typeof showMapLayers;
        if (!geo || !showMapLayers[layerKey]) return null;
        return (
          <StaticLayer
            key={key}
            geometry={geo}
            materialProps={getProps(layerStyles[layerKey])}
          />
        );
      })}
    </group>
  );
}

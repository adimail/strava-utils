import { useAppStore } from "@/store/useAppStore";
import { useMapData } from "@/hooks/useMapData";
import { Text } from "@react-three/drei";

export function MapLayers() {
  useMapData();

  const { mapGeometries, mapLabels, showMapLayers, layerStyles } =
    useAppStore();

  const layerMaterialProps = {
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  };

  return (
    <group>
      {mapGeometries.landuse && showMapLayers.landuse && (
        <lineSegments geometry={mapGeometries.landuse}>
          <lineBasicMaterial
            color={layerStyles.landuse.color}
            opacity={layerStyles.landuse.opacity}
            {...layerMaterialProps}
          />
        </lineSegments>
      )}

      {mapGeometries.water && showMapLayers.water && (
        <lineSegments geometry={mapGeometries.water}>
          <lineBasicMaterial
            color={layerStyles.water.color}
            opacity={layerStyles.water.opacity}
            {...layerMaterialProps}
          />
        </lineSegments>
      )}

      {mapGeometries.roads && showMapLayers.roads && (
        <lineSegments geometry={mapGeometries.roads}>
          <lineBasicMaterial
            color={layerStyles.roads.color}
            opacity={layerStyles.roads.opacity}
            {...layerMaterialProps}
          />
        </lineSegments>
      )}

      {mapGeometries.buildings && showMapLayers.buildings && (
        <lineSegments geometry={mapGeometries.buildings}>
          <lineBasicMaterial
            color={layerStyles.buildings.color}
            opacity={layerStyles.buildings.opacity}
            {...layerMaterialProps}
          />
        </lineSegments>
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

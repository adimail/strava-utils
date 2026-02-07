import { useAppStore } from "@/store/useAppStore";
import { useMapData } from "@/hooks/useMapData";
import { Text } from "@react-three/drei";

export function MapLayers() {
  useMapData();

  const { mapGeometries, mapLabels, showMapLayers } = useAppStore();

  const layerMaterialProps = {
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  };

  return (
    <group>
      {/* Landuse - Forests/Parks */}
      {mapGeometries.landuse && showMapLayers.landuse && (
        <lineSegments geometry={mapGeometries.landuse}>
          <lineBasicMaterial
            color="#2d5a27"
            opacity={0.6}
            {...layerMaterialProps}
          />
        </lineSegments>
      )}

      {/* Water Bodies */}
      {mapGeometries.water && showMapLayers.water && (
        <lineSegments geometry={mapGeometries.water}>
          <lineBasicMaterial
            color="#0ea5e9"
            opacity={0.8}
            {...layerMaterialProps}
          />
        </lineSegments>
      )}

      {/* Roads */}
      {mapGeometries.roads && showMapLayers.roads && (
        <lineSegments geometry={mapGeometries.roads}>
          <lineBasicMaterial
            color="#ffffff"
            opacity={0.8}
            {...layerMaterialProps}
          />
        </lineSegments>
      )}

      {/* Buildings */}
      {mapGeometries.buildings && showMapLayers.buildings && (
        <lineSegments geometry={mapGeometries.buildings}>
          <lineBasicMaterial
            color="#94a3b8"
            opacity={0.9}
            {...layerMaterialProps}
          />
        </lineSegments>
      )}

      {/* Labels */}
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


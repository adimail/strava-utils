import { useAppStore } from "@/store/useAppStore";
import { useMapData } from "@/hooks/useMapData";
import { Text } from "@react-three/drei";

export function MapLayers() {
    useMapData();

    const { mapGeometries, mapLabels, showMapLayers } = useAppStore();

    return (
        <group>
            {/* Landuse - Rendered as filled polygons */}
            {mapGeometries.landuse && showMapLayers.landuse && (
                <lineSegments geometry={mapGeometries.landuse}>
                    <lineBasicMaterial
                        color="#166534"
                        opacity={0.8}
                        transparent
                        depthWrite={false}
                        linewidth={2}
                    />
                </lineSegments>
            )}

            {/* Water Bodies - Bright blue */}
            {mapGeometries.water && showMapLayers.water && (
                <lineSegments geometry={mapGeometries.water}>
                    <lineBasicMaterial
                        color="#0ea5e9"
                        opacity={0.95}
                        transparent
                        depthWrite={false}
                        linewidth={3}
                    />
                </lineSegments>
            )}

            {/* Roads - White/Yellow based on type */}
            {mapGeometries.roads && showMapLayers.roads && (
                <lineSegments geometry={mapGeometries.roads}>
                    <lineBasicMaterial
                        color="#ffffff"
                        opacity={0.9}
                        transparent
                        depthWrite={false}
                        linewidth={2}
                    />
                </lineSegments>
            )}

            {/* Buildings - Solid structures */}
            {mapGeometries.buildings && showMapLayers.buildings && (
                <lineSegments geometry={mapGeometries.buildings}>
                    <lineBasicMaterial
                        color="#94a3b8"
                        opacity={1.0}
                        transparent={false}
                        linewidth={1}
                    />
                </lineSegments>
            )}

            {/* POIs - Landmarks */}
            {mapGeometries.pois && showMapLayers.pois && (
                <lineSegments geometry={mapGeometries.pois}>
                    <lineBasicMaterial
                        color="#fbbf24"
                        opacity={1.0}
                        transparent={false}
                        linewidth={1}
                    />
                </lineSegments>
            )}

            {/* Labels - Road names, place names, etc. */}
            {mapLabels && mapLabels.length > 0 && showMapLayers.roads && (
                mapLabels.map((label, idx) => (
                    <Text
                        key={idx}
                        position={[label.position.x, label.position.y + 5, label.position.z]}
                        fontSize={8}
                        color="white"
                        anchorX="center"
                        anchorY="middle"
                        outlineWidth={0.5}
                        outlineColor="black"
                    >
                        {label.text}
                    </Text>
                ))
            )}
        </group>
    );
}
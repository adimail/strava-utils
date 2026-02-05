import * as THREE from "three";
import { useAppStore } from "@/store/useAppStore";
import { useMemo } from "react";

export function RouteMarker() {
    const hoveredPointIndex = useAppStore((s) => s.hoveredPointIndex);
    const track = useAppStore((s) => s.track);
    const projection = useAppStore((s) => s.projection);
    const elevationGrid = useAppStore((s) => s.elevationGrid);
    const bbox = useAppStore((s) => s.bbox);

    const markerPosition = useMemo(() => {
        if (hoveredPointIndex === null || !track || !projection) return null;

        const p = track.points[hoveredPointIndex];
        const cart = projection.toCartesian(p);
        let y = cart.z;

        if (elevationGrid && bbox) {
            const latPct = 1 - (p.lat - bbox.minLat) / (bbox.maxLat - bbox.minLat);
            const lonPct = (p.lon - bbox.minLon) / (bbox.maxLon - bbox.minLon);

            const row = Math.floor(latPct * (elevationGrid.resolution - 1));
            const col = Math.floor(lonPct * (elevationGrid.resolution - 1));
            const idx = row * elevationGrid.resolution + col;

            if (idx >= 0 && idx < elevationGrid.data.length) {
                y = elevationGrid.data[idx];
            }
        }

        return new THREE.Vector3(cart.x, y + 8, -cart.y);
    }, [hoveredPointIndex, track, projection, elevationGrid, bbox]);

    if (!markerPosition) return null;

    return (
        <group position={markerPosition}>
            <mesh>
                <sphereGeometry args={[4, 16, 16]} />
                <meshStandardMaterial
                    color={0xfde047}
                    emissive={0xfde047}
                    emissiveIntensity={2}
                />
            </mesh>
            <pointLight color={0xfde047} intensity={500} distance={100} />
        </group>
    );
}
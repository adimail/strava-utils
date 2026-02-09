import * as THREE from "three";
import { useMapFeatures } from "@/hooks/useGeometryBackend";
import { useTopographerStore } from "@/features/topographer/store/useTopographerStore";
import { useEffect } from "react";

export function MapSection() {
  const trackId = useTopographerStore((s) => s.trackId);
  const setMapLayer = useTopographerStore((s) => s.setMapLayer);

  const { data, isLoading } = useMapFeatures(trackId, {
    enabled: !!trackId,
    layers: ["roads", "water", "buildings", "landuse"],
  });

  useEffect(() => {
    if (!data) return;

    Object.entries(data).forEach(([key, mesh]) => {
      if (!mesh || !mesh.vertices || mesh.vertices.length === 0) {
        return;
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute(
        "position",
        new THREE.Float32BufferAttribute(mesh.vertices, 3),
      );

      setMapLayer(key, geo);
    });
  }, [data, setMapLayer]);

  return (
    <div className="space-y-2">
      <h3 className="text-xs font-bold uppercase text-white/40">
        Map Overlays
      </h3>
      <div className="text-xs text-white/60">
        {isLoading ? "Streaming Tiles..." : "Vector Data Ready"}
      </div>
    </div>
  );
}

import * as THREE from "three";
import { useMapFeatures } from "@/hooks/useGeometryBackend";
import { useTopographerStore } from "@/store/useTopographerStore";
import { useEffect } from "react";

export function MapSection() {
  const {
    trackId,
    loadingPhase,
    setMapLayer,
    visualScale,
    settings,
    metadata,
  } = useTopographerStore();

  const { data } = useMapFeatures(trackId, {
    enabled: loadingPhase === "MAP" || loadingPhase === "COMPLETE",
    layers: ["roads", "water", "buildings", "landuse"],
  });

  useEffect(() => {
    // We re-run this effect whenever data arrives OR when settings change
    if (
      data &&
      metadata &&
      (loadingPhase === "MAP" || loadingPhase === "COMPLETE")
    ) {
      const minEle = metadata.stats.minEle;
      const vExag = settings.verticalExaggeration;
      const baseExag = settings.exaggeration;

      Object.entries(data).forEach(([key, mesh]) => {
        if (!mesh || !mesh.vertices || mesh.vertices.length === 0) return;

        const scaledVertices = new Float32Array(mesh.vertices.length);

        for (let i = 0; i < mesh.vertices.length; i += 3) {
          const x = mesh.vertices[i];
          const rawElevation = mesh.vertices[i + 1]; // This is (alt + offset) from Go backend
          const z = mesh.vertices[i + 2];

          // Apply the exact same deformation formula used in Terrain.tsx and Route.tsx
          // This "drapes" the map lines over the deformed 3D surface
          const drapedY =
            (baseExag + (rawElevation - minEle) * vExag) * visualScale;

          scaledVertices[i] = x * visualScale;
          scaledVertices[i + 1] = drapedY;
          scaledVertices[i + 2] = z * visualScale;
        }

        const geo = new THREE.BufferGeometry();
        geo.setAttribute(
          "position",
          new THREE.Float32BufferAttribute(scaledVertices, 3),
        );

        // This updates the store, which causes TopographerMap (Map.tsx) to re-render
        setMapLayer(key, geo);
      });
    }
  }, [
    data,
    loadingPhase,
    setMapLayer,
    visualScale,
    settings.exaggeration,
    settings.verticalExaggeration,
    metadata,
  ]);

  return null;
}

import * as THREE from "three";
import { useMapFeatures } from "@/hooks/useGeometryBackend";
import { useTopographerStore } from "@/features/topographer/store/useTopographerStore";
import { useEffect, useRef } from "react";

export function MapSection() {
  const { trackId, loadingPhase, setMapLayer } = useTopographerStore();
  const dataAppliedRef = useRef(false);

  const { data } = useMapFeatures(trackId, {
    enabled: loadingPhase === "MAP" && !dataAppliedRef.current,
    layers: ["roads", "water", "buildings", "landuse"],
  });

  useEffect(() => {
    if (data && loadingPhase === "MAP" && !dataAppliedRef.current) {
      Object.entries(data).forEach(([key, mesh]) => {
        if (!mesh || !mesh.vertices || mesh.vertices.length === 0) return;
        const geo = new THREE.BufferGeometry();
        geo.setAttribute(
          "position",
          new THREE.Float32BufferAttribute(mesh.vertices, 3),
        );
        setMapLayer(key, geo);
      });
      dataAppliedRef.current = true;
    }
  }, [data, loadingPhase, setMapLayer]);

  useEffect(() => {
    if (loadingPhase === "TERRAIN") {
      dataAppliedRef.current = false;
    }
  }, [loadingPhase]);

  return null;
}

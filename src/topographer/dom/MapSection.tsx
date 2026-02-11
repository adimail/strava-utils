import * as THREE from "three";
import { useMapFeatures } from "@/hooks/useGeometryBackend";
import { useTopographerStore } from "@/store/useTopographerStore";
import { useEffect, useRef } from "react";

export function MapSection() {
  const { trackId, loadingPhase, setMapLayer, visualScale } =
    useTopographerStore();
  const dataAppliedRef = useRef(false);

  const { data } = useMapFeatures(trackId, {
    enabled: loadingPhase === "MAP" && !dataAppliedRef.current,
    layers: ["roads", "water", "buildings", "landuse"],
  });

  useEffect(() => {
    if (data && loadingPhase === "MAP" && !dataAppliedRef.current) {
      Object.entries(data).forEach(([key, mesh]) => {
        if (!mesh || !mesh.vertices || mesh.vertices.length === 0) return;

        const scaledVertices = new Float32Array(mesh.vertices.length);
        for (let i = 0; i < mesh.vertices.length; i++) {
          scaledVertices[i] = mesh.vertices[i] * visualScale;
        }

        const geo = new THREE.BufferGeometry();
        geo.setAttribute(
          "position",
          new THREE.Float32BufferAttribute(scaledVertices, 3),
        );
        setMapLayer(key, geo);
      });
      dataAppliedRef.current = true;
    }
  }, [data, loadingPhase, setMapLayer, visualScale]);

  useEffect(() => {
    if (loadingPhase === "TERRAIN") {
      dataAppliedRef.current = false;
    }
  }, [loadingPhase]);

  return null;
}

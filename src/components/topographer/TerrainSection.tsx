import * as THREE from "three";
import { useTopographerStore } from "@/features/topographer/store/useTopographerStore";
import { useProgressiveTerrainChunks } from "@/hooks/useGeometryBackend";
import { useEffect, useMemo } from "react";

export function TerrainSection() {
  const trackId = useTopographerStore((s) => s.trackId);
  const setTerrain = useTopographerStore((s) => s.setTerrain);

  const resolution = 128;

  const geometry = useMemo(() => {
    const geo = new THREE.PlaneGeometry(
      2000,
      2000,
      resolution - 1,
      resolution - 1,
    );
    geo.rotateX(-Math.PI / 2);
    return geo;
  }, []);

  const { progress, isLoading } = useProgressiveTerrainChunks(
    trackId,
    resolution,
    {
      enabled: !!trackId,
      onChunkComplete: (chunk) => {
        const pos = geometry.attributes.position as THREE.BufferAttribute;

        chunk.gridIndices.forEach((idx, i) => {
          pos.setY(idx, chunk.elevations[i]);
        });

        pos.needsUpdate = true;
        geometry.computeVertexNormals();
      },
    },
  );

  useEffect(() => {
    if (geometry) setTerrain(geometry);
  }, [geometry]);

  return (
    <div className="space-y-2">
      <h3 className="text-xs font-bold uppercase text-white/40">Terrain</h3>

      {isLoading && (
        <div className="text-xs font-mono text-white/60">
          Loading {progress.toFixed(0)}%
        </div>
      )}
    </div>
  );
}

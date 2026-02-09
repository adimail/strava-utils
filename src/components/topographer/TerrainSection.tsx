import * as THREE from "three";
import { useTopographerStore } from "@/features/topographer/store/useTopographerStore";
import { useProgressiveTerrainChunks } from "@/hooks/useGeometryBackend";
import { useEffect, useMemo } from "react";
import { ProjectionSystem } from "@/processors/projection/coordinateTransform";

export function TerrainSection() {
  const trackId = useTopographerStore((s) => s.trackId);
  const metadata = useTopographerStore((s) => s.metadata);
  const setTerrain = useTopographerStore((s) => s.setTerrain);

  const resolution = 128;

  const geometry = useMemo(() => {
    if (!metadata) return null;

    const { bbox } = metadata;
    const proj = new ProjectionSystem(bbox.centerLat, bbox.centerLon);

    const topLeft = proj.toCartesian({ lat: bbox.maxLat, lon: bbox.minLon });
    const topRight = proj.toCartesian({ lat: bbox.maxLat, lon: bbox.maxLon });
    const bottomLeft = proj.toCartesian({ lat: bbox.minLat, lon: bbox.minLon });

    const widthMeters = Math.abs(topRight.x - topLeft.x);
    const heightMeters = Math.abs(bottomLeft.y - topLeft.y);

    const geo = new THREE.PlaneGeometry(
      widthMeters,
      heightMeters,
      resolution - 1,
      resolution - 1,
    );
    geo.rotateX(-Math.PI / 2);
    return geo;
  }, [metadata]);

  const { progress, isLoading } = useProgressiveTerrainChunks(
    trackId,
    resolution,
    {
      enabled: !!trackId && !!geometry,
      onChunkComplete: (chunk) => {
        if (!geometry) return;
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
  }, [geometry, setTerrain]);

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

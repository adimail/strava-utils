import * as THREE from "three";
import { useTopographerStore } from "@/store/useTopographerStore";
import { useProgressiveTerrainChunks } from "@/hooks/useGeometryBackend";
import { useEffect, useMemo } from "react";

export function TerrainSection() {
  const {
    trackId,
    metadata,
    settings,
    loadingPhase,
    setLoadingPhase,
    setTerrain,
    initializeElevationData,
    updateElevationChunk,
    visualScale,
  } = useTopographerStore();

  const geometry = useMemo(() => {
    if (!metadata || !trackId) return null;
    const { dimensions } = metadata;
    const geo = new THREE.PlaneGeometry(
      dimensions.width * visualScale,
      dimensions.height * visualScale,
      settings.resolution - 1,
      settings.resolution - 1,
    );
    geo.rotateX(-Math.PI / 2);
    return geo;
  }, [metadata, settings.resolution, trackId, visualScale]);

  const { progress, isLoading } = useProgressiveTerrainChunks(
    trackId,
    settings.resolution,
    {
      enabled: !!trackId && !!metadata && loadingPhase === "TERRAIN",
      onInitialize: (size) =>
        initializeElevationData(size, metadata?.stats.minEle || 0),
      onChunkLoad: (chunk) => {
        if (!geometry || !metadata) return;
        updateElevationChunk(chunk.gridIndices, chunk.elevations);
        const pos = geometry.attributes.position as THREE.BufferAttribute;
        const minEle = metadata.stats.minEle;
        const vExag = settings.verticalExaggeration;
        const baseExag = settings.exaggeration;
        chunk.gridIndices.forEach((idx, i) => {
          const rawEle = chunk.elevations[i];
          const scaledY = (baseExag + (rawEle - minEle) * vExag) * visualScale;
          pos.setY(idx, scaledY);
        });
        pos.needsUpdate = true;
        geometry.computeVertexNormals();
      },
      onComplete: () => setLoadingPhase("ROUTE"),
    },
  );

  useEffect(() => {
    if (geometry) setTerrain(geometry);
  }, [geometry, setTerrain]);

  if (!isLoading && progress < 100 && loadingPhase === "TERRAIN") return null;
  return (
    <div className="flex justify-between items-center text-[10px] font-mono">
      <span className="text-white/40 uppercase">Terrain</span>
      <span className={progress === 100 ? "text-green-400" : "text-brand"}>
        {progress}%
      </span>
    </div>
  );
}

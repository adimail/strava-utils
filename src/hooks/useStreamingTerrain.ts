import { useQuery } from '@tanstack/react-query';
import { useAppStore } from '@/store/useAppStore';
import { fetchTerrainBatch } from '@/services/terrain-streaming';
import { updateTerrainRegion } from '@/processors/terrain/updateTerrainRegion';
import type { BoundingBox } from '@/processors/gpx/computeBoundingBox';

interface UseStreamingTerrainOptions {
  bbox: BoundingBox | null;
  resolution: number;
  enabled?: boolean;
}

export function useStreamingTerrain({ bbox, resolution, enabled = true }: UseStreamingTerrainOptions) {
  const { 
    initializeElevationGrid, 
    updateElevationBatch,
    terrainGeometry,
    settings
  } = useAppStore();
  
  return useQuery({
    queryKey: ['terrain-streaming', bbox, resolution],
    queryFn: async () => {
      if (!bbox) throw new Error('No bounding box');
      
      const ROWS_PER_BATCH = 10;
      const totalBatches = Math.ceil(resolution / ROWS_PER_BATCH);
      
      initializeElevationGrid(resolution, totalBatches);
      
      const CONCURRENCY = 3;
      let completed = 0;
      
      const batchIndices = Array.from({ length: totalBatches }, (_, i) => i);
      
      for (let i = 0; i < batchIndices.length; i += CONCURRENCY) {
        const chunk = batchIndices.slice(i, i + CONCURRENCY);
        
        await Promise.all(
          chunk.map(async (batchIndex) => {
            const batch = await fetchTerrainBatch(
              bbox,
              resolution,
              batchIndex,
              ROWS_PER_BATCH
            );
            
            updateElevationBatch(batch);
            
            if (terrainGeometry) {
              updateTerrainRegion(
                terrainGeometry,
                batch.data,
                {
                  startRow: batch.startRow,
                  endRow: batch.endRow,
                  resolution
                },
                settings.exaggeration
              );
            }
            
            completed++;
          })
        );
      }
      
      return { complete: true, totalBatches, completed };
    },
    enabled: enabled && !!bbox && !!terrainGeometry,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    retry: false
  });
}
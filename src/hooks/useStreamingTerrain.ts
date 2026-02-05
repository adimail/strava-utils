import { useQuery } from '@tanstack/react-query';
import { useAppStore } from '@/store/useAppStore';
import { fetchElevationChunk } from '@/services/terrain-streaming';
import { updateTerrainIndices } from '@/processors/terrain/updateTerrainIndices';
import proj4 from "proj4";

export function useStreamingTerrain({ bbox, resolution, enabled = true }: any) {
  const { 
    initializeElevationGrid, 
    updateElevationChunk,
    terrainGeometry,
    settings
  } = useAppStore();
  
  return useQuery({
    queryKey: ['terrain-streaming', bbox, resolution],
    queryFn: async () => {
      if (!bbox || !terrainGeometry) throw new Error('Initialization failed');
      
      const CHUNK_SIZE = 100;
      const totalPoints = resolution * resolution;
      const totalChunks = Math.ceil(totalPoints / CHUNK_SIZE);
      
      initializeElevationGrid(resolution, totalChunks);
      
      // 1. Generate Global Grid
      const converter = proj4("EPSG:4326", "EPSG:3857");
      const [minX, minY] = converter.forward([bbox.minLon, bbox.minLat]);
      const [maxX, maxY] = converter.forward([bbox.maxLon, bbox.maxLat]);
      const widthMeters = maxX - minX;
      const heightMeters = maxY - minY;

      const allPoints = [];
      for (let row = 0; row < resolution; row++) {
        const currentY = maxY - (row * heightMeters / (resolution - 1));
        for (let col = 0; col < resolution; col++) {
          const currentX = minX + (col * widthMeters / (resolution - 1));
          const [lon, lat] = converter.inverse([currentX, currentY]);
          allPoints.push({ lat, lng: lon, index: row * resolution + col });
        }
      }

      // 2. Process Chunks with Concurrency
      const CONCURRENCY = 3;
      const chunks: any[] = [];
      for (let i = 0; i < allPoints.length; i += CHUNK_SIZE) {
        chunks.push(allPoints.slice(i, i + CHUNK_SIZE));
      }

      const worker = async (queue: typeof chunks) => {
        while (queue.length > 0) {
          const chunk = queue.shift()!;
          const result = await fetchElevationChunk(chunk);
          
          // IMMEDIATE RENDER
          updateElevationChunk(result.indices, result.elevations);
          updateTerrainIndices(
            terrainGeometry, 
            result.indices, 
            result.elevations, 
            settings.exaggeration
          );
        }
      };

      const workers = Array(CONCURRENCY).fill(null).map(() => worker(chunks));
      await Promise.all(workers);
      
      return { complete: true };
    },
    enabled: enabled && !!bbox && !!terrainGeometry,
    staleTime: Infinity,
    retry: false
  });
}
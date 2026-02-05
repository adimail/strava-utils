import { useQuery } from '@tanstack/react-query';
import { useAppStore } from '@/store/useAppStore';
import { fetchElevationChunk } from '@/services/terrain-streaming';
import { updateTerrainIndices } from '@/processors/terrain/updateTerrainIndices';
import { projectRouteToTerrain } from '@/processors/route/projectRouteToTerrain';

export function useStreamingTerrain({ bbox, resolution, enabled = true }: any) {
  const { 
    initializeElevationGrid, 
    updateElevationChunk,
    terrainGeometry,
    setGeometries,
    track,
    projection,
    settings
  } = useAppStore();
  
  return useQuery({
    queryKey: ['terrain-streaming', bbox, resolution],
    queryFn: async () => {
      if (!bbox || !terrainGeometry || !projection || !track) return;
      
      const totalPoints = resolution * resolution;
      const CHUNK_SIZE = 100;
      initializeElevationGrid(resolution, Math.ceil(totalPoints / CHUNK_SIZE));
      
      // Generate sampling points based on UTM bounds
      const allPoints = [];
      const latStep = (bbox.maxLat - bbox.minLat) / (resolution - 1);
      const lonStep = (bbox.maxLon - bbox.minLon) / (resolution - 1);

      for (let row = 0; row < resolution; row++) {
        const lat = bbox.maxLat - (row * latStep);
        for (let col = 0; col < resolution; col++) {
          const lon = bbox.minLon + (col * lonStep);
          allPoints.push({ lat, lng: lon, index: row * resolution + col });
        }
      }

      // Fetching loop...
      const chunks = [];
      for (let i = 0; i < allPoints.length; i += CHUNK_SIZE) {
        chunks.push(allPoints.slice(i, i + CHUNK_SIZE));
      }

      for (const chunk of chunks) {
        const result = await fetchElevationChunk(chunk);
        updateElevationChunk(result.indices, result.elevations);
        updateTerrainIndices(terrainGeometry, result.indices, result.elevations, settings.exaggeration);
      }

      // FINAL STEP: Drape the route now that terrain is settled
      const grid = useAppStore.getState().elevationGrid;
      const drapedRoute = projectRouteToTerrain(
        track.points, 
        projection, 
        grid, 
        bbox, 
        settings.exaggeration
      );
      
      setGeometries(terrainGeometry, drapedRoute);
      return { complete: true };
    },
    enabled: enabled && !!bbox && !!terrainGeometry,
    staleTime: Infinity
  });
}
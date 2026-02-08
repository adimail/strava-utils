import { useQuery } from "@tanstack/react-query";
import { useAppStore } from "@/store/useAppStore";
import { fetchElevationChunkCartesian } from "@/services/terrain-streaming";
import { updateTerrainIndices } from "@/processors/terrain/updateTerrainIndices";
import { projectRouteToTerrain } from "@/processors/route/projectRouteToTerrain";

export function useStreamingTerrain({ bbox, resolution, enabled = true }: any) {
  const {
    initializeElevationGrid,
    updateElevationChunk,
    terrainGeometry,
    setGeometries,
    track,
    projection,
    settings,
  } = useAppStore();

  return useQuery({
    queryKey: ["terrain-streaming", bbox, resolution],
    queryFn: async () => {
      if (!bbox || !terrainGeometry || !projection || !track) return;

      const totalPoints = resolution * resolution;
      const CHUNK_SIZE = 100;
      initializeElevationGrid(resolution, Math.ceil(totalPoints / CHUNK_SIZE));

      // Generate chunk indices (not lat/lon points anymore)
      const allIndices: number[] = [];
      for (let i = 0; i < totalPoints; i++) {
        allIndices.push(i);
      }

      // Split into chunks of 100 indices
      const chunks: number[][] = [];
      for (let i = 0; i < allIndices.length; i += CHUNK_SIZE) {
        chunks.push(allIndices.slice(i, i + CHUNK_SIZE));
      }

      // Fetch each chunk using Cartesian-based method
      for (const chunkIndices of chunks) {
        const result = await fetchElevationChunkCartesian(
          projection,
          bbox,
          resolution,
          chunkIndices,
        );

        updateElevationChunk(result.indices, result.elevations);
        const currentMin = useAppStore.getState().minElevation;
        const currentVertEx =
          useAppStore.getState().settings.verticalExaggeration;
        updateTerrainIndices(
          terrainGeometry,
          result.indices,
          result.elevations,
          currentMin,
          settings.exaggeration,
          currentVertEx,
        );
      }

      // After all chunks loaded, drape the route
      const grid = useAppStore.getState().elevationGrid;
      const minEle = useAppStore.getState().minElevation;
      const { verticalExaggeration, routeHeight, routeWidth } =
        useAppStore.getState().settings;
      const drapedRoute = projectRouteToTerrain(
        track.points,
        projection,
        grid,
        bbox,
        minEle,
        verticalExaggeration,
        routeHeight,
        routeWidth,
      );

      setGeometries(terrainGeometry, drapedRoute);
      return { complete: true };
    },
    enabled: enabled && !!bbox && !!terrainGeometry,
    staleTime: Infinity,
  });
}


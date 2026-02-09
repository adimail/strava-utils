import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  uploadGPXTrack,
  getTerrainChunk,
  getRouteGeometry,
  getMapFeatures,
  listTracks,
  deleteTrack,
  checkHealth,
  type TerrainChunk,
} from "@/services/geometry";
import * as React from "react";

// ============================================================================
// QUERY KEYS (for cache management)
// ============================================================================

export const geometryKeys = {
  all: ["geometry"] as const,
  tracks: () => [...geometryKeys.all, "tracks"] as const,
  track: (id: string) => [...geometryKeys.all, "track", id] as const,
  terrainChunk: (id: string, chunkIndex: number, resolution: number) =>
    [
      ...geometryKeys.track(id),
      "terrain-chunk",
      chunkIndex,
      resolution,
    ] as const,
  route: (id: string, resolution: number) =>
    [...geometryKeys.track(id), "route", resolution] as const,
  map: (id: string, layers: string[], resolution: number, zoom: number) =>
    [
      ...geometryKeys.track(id),
      "map",
      layers.join(","),
      resolution,
      zoom,
    ] as const,
  health: () => [...geometryKeys.all, "health"] as const,
};

// ============================================================================
// UPLOAD TRACK
// ============================================================================

export function useUploadTrack() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: uploadGPXTrack,
    onSuccess: (data) => {
      // Invalidate tracks list
      queryClient.invalidateQueries({ queryKey: geometryKeys.tracks() });

      // Set track data in cache
      queryClient.setQueryData(geometryKeys.track(data.trackId), data);
    },
  });
}

// ============================================================================
// TERRAIN CHUNK (Single chunk fetch)
// ============================================================================

export function useTerrainChunk(
  trackId: string | null,
  chunkIndex: number,
  resolution: number = 128,
  options: { enabled?: boolean } = {},
) {
  return useQuery({
    queryKey: geometryKeys.terrainChunk(trackId || "", chunkIndex, resolution),
    queryFn: () => getTerrainChunk(trackId!, chunkIndex, resolution),
    enabled: !!trackId && (options.enabled ?? true),
    staleTime: Infinity, // Terrain chunks never change
    gcTime: 1000 * 60 * 60, // Cache for 1 hour
  });
}

// ============================================================================
// PROGRESSIVE TERRAIN LOADING (All chunks)
// ============================================================================

export function useProgressiveTerrainChunks(
  trackId: string | null,
  resolution: number = 128,
  options: {
    enabled?: boolean;
    onChunkComplete?: (chunk: TerrainChunk) => void;
  } = {},
) {
  const totalPoints = resolution * resolution;
  const CHUNK_SIZE = 100;
  const totalChunks = Math.ceil(totalPoints / CHUNK_SIZE);

  // Use a custom solution for progressive loading
  const [loadedChunks, setLoadedChunks] = React.useState<number>(0);
  const [isLoading, setIsLoading] = React.useState(false);
  const [error, setError] = React.useState<Error | null>(null);

  React.useEffect(() => {
    if (!trackId || !options.enabled) return;

    let isCancelled = false;
    setIsLoading(true);
    setLoadedChunks(0);
    setError(null);

    async function loadChunks() {
      for (let i = 0; i < totalChunks; i++) {
        if (isCancelled) break;

        try {
          const chunk = await getTerrainChunk(trackId!, i, resolution);

          if (!isCancelled) {
            options.onChunkComplete?.(chunk);
            setLoadedChunks(i + 1);
          }
        } catch (err) {
          if (!isCancelled) {
            setError(err as Error);
            setIsLoading(false);
            break;
          }
        }
      }

      if (!isCancelled) {
        setIsLoading(false);
      }
    }

    loadChunks();

    return () => {
      isCancelled = true;
    };
  }, [trackId, resolution, options.enabled]);

  return {
    isLoading,
    error,
    loadedChunks,
    totalChunks,
    progress: totalChunks > 0 ? (loadedChunks / totalChunks) * 100 : 0,
  };
}

// ============================================================================
// ROUTE GEOMETRY
// ============================================================================

export function useRouteGeometry(
  trackId: string | null,
  resolution: number = 128,
  options: { enabled?: boolean } = {},
) {
  return useQuery({
    queryKey: geometryKeys.route(trackId || "", resolution),
    queryFn: () => getRouteGeometry(trackId!, resolution),
    enabled: !!trackId && (options.enabled ?? true),
    staleTime: Infinity, // Route geometry never changes for same resolution
    gcTime: 1000 * 60 * 60, // Cache for 1 hour
  });
}

// ============================================================================
// MAP FEATURES
// ============================================================================

export function useMapFeatures(
  trackId: string | null,
  options: {
    layers?: string[];
    resolution?: number;
    zoom?: number;
    enabled?: boolean;
  } = {},
) {
  const layers = options.layers || ["roads", "water", "buildings", "landuse"];
  const resolution = options.resolution || 128;
  const zoom = options.zoom || 14;

  return useQuery({
    queryKey: geometryKeys.map(trackId || "", layers, resolution, zoom),
    queryFn: () =>
      getMapFeatures(trackId!, {
        layers,
        resolution,
        zoom,
      }),
    enabled: !!trackId && (options.enabled ?? true),
    staleTime: Infinity, // Map features never change
    gcTime: 1000 * 60 * 60, // Cache for 1 hour
  });
}

// ============================================================================
// TRACKS LIST
// ============================================================================

export function useTracksList(options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: geometryKeys.tracks(),
    queryFn: listTracks,
    enabled: options.enabled ?? true,
    staleTime: 1000 * 60, // Consider fresh for 1 minute
    refetchInterval: 1000 * 60 * 5, // Refetch every 5 minutes
  });
}

// ============================================================================
// DELETE TRACK
// ============================================================================

export function useDeleteTrack() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: deleteTrack,
    onSuccess: (_, trackId) => {
      // Invalidate tracks list
      queryClient.invalidateQueries({ queryKey: geometryKeys.tracks() });

      // Remove track from cache
      queryClient.removeQueries({ queryKey: geometryKeys.track(trackId) });
    },
  });
}

// ============================================================================
// HEALTH CHECK
// ============================================================================

export function useHealthCheck(
  options: { enabled?: boolean; refetchInterval?: number } = {},
) {
  return useQuery({
    queryKey: geometryKeys.health(),
    queryFn: checkHealth,
    enabled: options.enabled ?? true,
    refetchInterval: options.refetchInterval || 1000 * 30, // Every 30 seconds
    retry: false,
  });
}

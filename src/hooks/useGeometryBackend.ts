import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  uploadGPXTrack,
  getTerrainChunk,
  getRoutePath,
  getMapFeatures,
  listTracks,
  deleteTrack,
  checkHealth,
  type TerrainChunk,
} from "@/services/geometry";
import { useState, useEffect } from "react";

// ============================================================================
// QUERY KEYS
// ============================================================================

export const geometryKeys = {
  all: ["geometry"] as const,
  tracks: () => [...geometryKeys.all, "tracks"] as const,
  track: (id: string) => [...geometryKeys.all, "track", id] as const,
  routePath: (id: string) => [...geometryKeys.track(id), "route-path"] as const,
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
      queryClient.invalidateQueries({ queryKey: geometryKeys.tracks() });
      queryClient.setQueryData(geometryKeys.track(data.trackId), data);
    },
  });
}

// ============================================================================
// PROGRESSIVE TERRAIN LOADING
// ============================================================================

export function useProgressiveTerrainChunks(
  trackId: string | null,
  resolution: number = 128,
  options: {
    enabled?: boolean;
    onInitialize?: (size: number) => void;
    onChunkLoad?: (chunk: TerrainChunk) => void;
    onComplete?: () => void;
  } = {},
) {
  const [progress, setProgress] = useState(0);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!trackId || !options.enabled) return;

    let isCancelled = false;
    const totalPoints = resolution * resolution;
    const CHUNK_SIZE = 100;
    const totalChunks = Math.ceil(totalPoints / CHUNK_SIZE);

    const load = async () => {
      setIsLoading(true);
      setProgress(0);
      if (options.onInitialize) options.onInitialize(totalPoints);
      for (let i = 0; i < totalChunks; i++) {
        if (isCancelled) break;
        try {
          const chunk = await getTerrainChunk(trackId, i, resolution);
          if (!isCancelled && options.onChunkLoad) {
            options.onChunkLoad(chunk);
            setProgress(Math.round(((i + 1) / totalChunks) * 100));
          }
        } catch (e) {
          console.error("Failed to load chunk", i, e);
        }
      }
      if (!isCancelled) {
        setIsLoading(false);
        if (options.onComplete) options.onComplete();
      }
    };

    load();

    return () => {
      isCancelled = true;
    };
  }, [trackId, resolution, options.enabled]);

  return { progress, isLoading };
}

// ============================================================================
// ROUTE PATH (2D)
// ============================================================================

export function useRoutePath(
  trackId: string | null,
  options: { enabled?: boolean } = {},
) {
  return useQuery({
    queryKey: geometryKeys.routePath(trackId || ""),
    queryFn: () => getRoutePath(trackId!),
    enabled: !!trackId && (options.enabled ?? true),
    staleTime: Infinity,
    gcTime: 1000 * 60 * 60,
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
    queryFn: () => getMapFeatures(trackId!, { layers, resolution, zoom }),
    enabled: !!trackId && (options.enabled ?? true),
    staleTime: Infinity,
    gcTime: 1000 * 60 * 60,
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
    staleTime: 1000 * 60,
    refetchInterval: 1000 * 60 * 5,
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
      queryClient.invalidateQueries({ queryKey: geometryKeys.tracks() });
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
    refetchInterval: options.refetchInterval || 1000 * 30,
    retry: false,
  });
}

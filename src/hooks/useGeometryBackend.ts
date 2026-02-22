import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  uploadGPXTrack,
  updateTrackSettings,
  getTerrainChunk,
  getRoutePath,
  getMapFeatures,
  listTracks,
  deleteTrack,
  checkHealth,
  type TerrainChunk,
} from "@/services/geometry";
import { useState, useEffect } from "react";
import { TopographerSettings } from "@/store/useTopographerStore";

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

export function useUpdateTrackSettings() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      trackId,
      settings,
    }: {
      trackId: string;
      settings: TopographerSettings;
    }) => updateTrackSettings(trackId, settings),
    onSuccess: (data) => {
      queryClient.setQueryData(geometryKeys.track(data.trackId), data);
    },
  });
}

export function useProgressiveTerrainChunks(
  trackId: string | null,
  resolution: number = 128,
  options: {
    enabled?: boolean;
    onInitialize?: (size: number) => void;
    onChunkLoad?: (chunk: TerrainChunk) => void;
    onComplete?: () => void;
    onError?: (err: any) => void;
  } = {},
) {
  const [progress, setProgress] = useState(0);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!trackId || !options.enabled) return;

    const controller = new AbortController();
    let isCancelled = false;
    const totalPoints = resolution * resolution;
    const CHUNK_SIZE = 10000;
    const totalChunks = Math.ceil(totalPoints / CHUNK_SIZE);

    const load = async () => {
      setIsLoading(true);
      setProgress(0);
      if (options.onInitialize) options.onInitialize(totalPoints);

      try {
        for (let i = 0; i < totalChunks; i++) {
          if (isCancelled) break;
          const chunk = await getTerrainChunk(
            trackId,
            i,
            resolution,
            controller.signal,
          );
          if (!isCancelled && options.onChunkLoad) {
            options.onChunkLoad(chunk);
            setProgress(Math.round(((i + 1) / totalChunks) * 100));
          }
        }
        if (!isCancelled) {
          setIsLoading(false);
          if (options.onComplete) options.onComplete();
        }
      } catch (e: any) {
        if (e.name === "AbortError") return;
        setIsLoading(false);
        if (options.onError) options.onError(e);
      }
    };

    load();

    return () => {
      isCancelled = true;
      controller.abort();
    };
  }, [trackId, resolution, options.enabled]);

  return { progress, isLoading };
}

export function useRoutePath(
  trackId: string | null,
  options: { enabled?: boolean } = {},
) {
  return useQuery({
    queryKey: geometryKeys.routePath(trackId || ""),
    queryFn: () => getRoutePath(trackId!),
    enabled: !!trackId && (options.enabled ?? true),
    staleTime: 0,
  });
}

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
    staleTime: 0,
  });
}

export function useTracksList() {
  return useQuery({
    queryKey: geometryKeys.tracks(),
    queryFn: listTracks,
  });
}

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

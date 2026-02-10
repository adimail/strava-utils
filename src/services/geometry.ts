import { apiFetch } from "@/api/backend";

// ============================================================================
// TYPE DEFINITIONS
// ============================================================================

export interface TrackMetadata {
  trackId: string;
  name: string;
  stats: {
    distanceKm: number;
    elevationGain: number;
    elevationLoss: number;
    minEle: number;
    maxEle: number;
    movingTimeSec: number;
    avgPace: string;
    hasTimeData: boolean;
  };
  bbox: {
    minLat: number;
    maxLat: number;
    minLon: number;
    maxLon: number;
    centerLat: number;
    centerLon: number;
  };
  dimensions: {
    width: number;
    height: number;
  };
  pointCount: number;
  createdAt: string;
}

export interface TerrainChunk {
  gridIndices: number[];
  elevations: number[];
}

export interface RoutePathResponse {
  path: { x: number; y: number }[];
}

export interface FeatureMesh {
  vertices: number[];
  segments: number[][];
  count: number;
}

export interface MapFeatures {
  roads?: FeatureMesh;
  water?: FeatureMesh;
  buildings?: FeatureMesh;
  landuse?: FeatureMesh;
}

export interface TrackListItem {
  trackId: string;
  name: string;
  uploadedAt: string;
}

export interface TrackListResponse {
  tracks: TrackListItem[];
  total: number;
}

// ============================================================================
// API FUNCTIONS
// ============================================================================

export async function uploadGPXTrack(file: File): Promise<TrackMetadata> {
  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch("/backend/tracks", {
    method: "POST",
    body: formData,
  });

  if (!response.ok) {
    const error = await response
      .json()
      .catch(() => ({ error: "Upload failed" }));
    throw new Error(error.error || "Upload failed");
  }

  return response.json();
}

export async function getTerrainChunk(
  trackId: string,
  chunkIndex: number,
  resolution: number = 128,
): Promise<TerrainChunk> {
  return apiFetch<TerrainChunk>(
    `/tracks/${trackId}/terrain/chunk/${chunkIndex}?res=${resolution}`,
  );
}

export async function getRoutePath(
  trackId: string,
): Promise<RoutePathResponse> {
  return apiFetch<RoutePathResponse>(`/tracks/${trackId}/route`);
}

export async function getMapFeatures(
  trackId: string,
  options: {
    layers?: string[];
    resolution?: number;
    zoom?: number;
  } = {},
): Promise<MapFeatures> {
  const params = new URLSearchParams();

  if (options.layers && options.layers.length > 0) {
    params.append("layers", options.layers.join(","));
  }

  if (options.resolution) {
    params.append("resolution", options.resolution.toString());
  }

  if (options.zoom) {
    params.append("zoom", options.zoom.toString());
  }

  const query = params.toString();
  const url = `/tracks/${trackId}/map${query ? `?${query}` : ""}`;

  return apiFetch<MapFeatures>(url);
}

export async function listTracks(): Promise<TrackListResponse> {
  return apiFetch<TrackListResponse>("/tracks");
}

export async function deleteTrack(trackId: string): Promise<void> {
  return apiFetch<void>(`/tracks/${trackId}`, {
    method: "DELETE",
  });
}

export async function checkHealth(): Promise<{
  status: string;
  services: {
    elevation?: string;
    tiles?: string;
    cache?: string;
  };
}> {
  return apiFetch("/health");
}

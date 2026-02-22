import { apiFetch } from "@/api";
import { TextLabel, TopographerSettings } from "@/store/useTopographerStore";

export interface TrackMetadata {
  trackId: string;
  name: string;
  status: "processing" | "ready" | "error";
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
  dimensions: { width: number; height: number };
  pointCount: number;
  createdAt: string;
  labels: TextLabel[];
  settings: TopographerSettings;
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

export async function uploadGPXTrack(file: File): Promise<TrackMetadata> {
  const formData = new FormData();
  formData.append("file", file);
  const response = await fetch("/backend/tracks", {
    method: "POST",
    body: formData,
  });
  if (!response.ok) throw new Error("Upload failed");
  return response.json();
}

export async function updateTrackLabels(
  trackId: string,
  labels: TextLabel[],
): Promise<TrackMetadata> {
  return apiFetch<TrackMetadata>(`/tracks/${trackId}/labels`, {
    method: "PUT",
    data: labels,
  });
}

export async function updateTrackSettings(
  trackId: string,
  settings: TopographerSettings,
): Promise<TrackMetadata> {
  return apiFetch<TrackMetadata>(`/tracks/${trackId}/settings`, {
    method: "PUT",
    data: settings,
  });
}

export async function getTerrainChunk(
  trackId: string,
  chunkIndex: number,
  resolution: number,
  signal?: AbortSignal,
): Promise<TerrainChunk> {
  return apiFetch<TerrainChunk>(
    `/tracks/${trackId}/terrain/chunk/${chunkIndex}?res=${resolution}`,
    { signal },
  );
}

export async function getRoutePath(
  trackId: string,
): Promise<RoutePathResponse> {
  return apiFetch<RoutePathResponse>(`/tracks/${trackId}/route`);
}

export async function getMapFeatures(
  trackId: string,
  options: any,
): Promise<MapFeatures> {
  const params = new URLSearchParams(options).toString();
  return apiFetch<MapFeatures>(`/tracks/${trackId}/map?${params}`);
}

export async function listTracks(): Promise<TrackListResponse> {
  return apiFetch<TrackListResponse>("/tracks");
}

export async function deleteTrack(trackId: string): Promise<void> {
  return apiFetch<void>(`/tracks/${trackId}`, { method: "DELETE" });
}

export async function checkHealth(): Promise<any> {
  return apiFetch("/health");
}

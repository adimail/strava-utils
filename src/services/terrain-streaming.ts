import { apiFetch } from "@/api/client";

export interface ElevationResponse {
  results: { elevation: number }[];
}

export interface ChunkResult {
  indices: number[];
  elevations: Float32Array;
}

/**
 * Fetches elevation for exactly one chunk (max 100 points)
 */
export async function fetchElevationChunk(
  points: { lat: number; lng: number; index: number }[]
): Promise<ChunkResult> {
  const locations = points.map(p => `${p.lat.toFixed(6)},${p.lng.toFixed(6)}`).join('|');
  const indices = points.map(p => p.index);
  const elevations = new Float32Array(points.length);

  try {
    const response = await apiFetch<ElevationResponse>("/v1/srtm-india", {
      method: "POST",
      data: { locations, interpolation: "cubic" },
      suppressToastOn: [400, 429, 500]
    });

    if (response?.results) {
      response.results.forEach((res, i) => {
        elevations[i] = res.elevation ?? 0;
      });
    }
  } catch (error) {
    console.error("Chunk fetch failed, returning sea-level data", error);
  }

  return { indices, elevations };
}
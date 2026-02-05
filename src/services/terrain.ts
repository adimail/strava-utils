import { apiFetch } from "@/api/client";
import type { BoundingBox } from "@/processors/gpx/computeBoundingBox";

export interface ElevationResponse {
  data: number[]; // Flat array of heights
  width: number;
  height: number;
  minEle: number;
  maxEle: number;
}

export const terrainService = {
  async fetchElevation(bbox: BoundingBox, resolution: number = 128): Promise<ElevationResponse> {
    return apiFetch<ElevationResponse>("/terrain/elevation", {
      method: "POST",
      data: {
        bbox,
        resolution
      },
      systemErrorMessage: "Failed to fetch elevation data. Using flat terrain fallback."
    });
  }
};

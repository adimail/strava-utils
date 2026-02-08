import { apiFetch } from "./client";
import { ParsedTrack } from "@/processors/gpx/parseGpx";

export interface BackendTerrainMesh {
  vertices: number[];
  indices: number[];
}

export interface ProcessedResponse {
  track: ParsedTrack;
  terrain: BackendTerrainMesh;
}

export async function processGPXOnBackend(
  file: File,
  settings: {
    resolution: number;
    verticalExaggeration: number;
  },
): Promise<ProcessedResponse> {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("resolution", settings.resolution.toString());
  formData.append(
    "verticalExaggeration",
    settings.verticalExaggeration.toString(),
  );

  return apiFetch<ProcessedResponse>("/v1/process", {
    method: "POST",
    data: formData,
  });
}

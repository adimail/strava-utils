import { apiFetch } from "@/api/client";
import type { ProjectionSystem } from "@/processors/projection/coordinateTransform";
import type { BoundingBox } from "@/processors/gpx/computeBoundingBox";

export interface ElevationResponse {
  results: { elevation: number }[];
}

export interface ChunkResult {
  indices: number[];
  elevations: Float32Array;
}

/**
 * Generates grid points in Cartesian space, then converts
 * to lat/lon for elevation lookup. This ensures geographic accuracy.
 */
export async function fetchElevationChunkCartesian(
  projection: ProjectionSystem,
  bbox: BoundingBox,
  resolution: number,
  chunkIndices: number[]
): Promise<ChunkResult> {
  
  // Calculate Cartesian grid parameters (same as terrain generation)
  const topLeft = projection.toCartesian({ lat: bbox.maxLat, lon: bbox.minLon });
  const topRight = projection.toCartesian({ lat: bbox.maxLat, lon: bbox.maxLon });
  const bottomLeft = projection.toCartesian({ lat: bbox.minLat, lon: bbox.minLon });
  
  const widthMeters = Math.abs(topRight.x - topLeft.x);
  const heightMeters = Math.abs(bottomLeft.y - topLeft.y);
  
  const gridOriginX = topLeft.x;
  const gridOriginZ = -topLeft.y;
  
  const stepX = widthMeters / (resolution - 1);
  const stepZ = heightMeters / (resolution - 1);

  // Convert chunk indices to lat/lon requests
  const requests: { lat: number; lng: number; index: number }[] = [];
  
  for (const globalIdx of chunkIndices) {
    const row = Math.floor(globalIdx / resolution);
    const col = globalIdx % resolution;
    
    // Calculate Cartesian position
    const x = gridOriginX + col * stepX;
    const z = gridOriginZ + row * stepZ;
    const y_cart = -z; // Convert back to Y coordinate
    
    // Reverse the projection: Cartesian → Lat/Lon
    const latLon = projection.toGeographic(x, y_cart);
    
    requests.push({
      lat: latLon.lat,
      lng: latLon.lon,
      index: globalIdx
    });
  }

  const elevations = new Float32Array(chunkIndices.length);
  const locations = requests.map(r => `${r.lat.toFixed(6)},${r.lng.toFixed(6)}`).join('|');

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

  return { indices: chunkIndices, elevations };
}
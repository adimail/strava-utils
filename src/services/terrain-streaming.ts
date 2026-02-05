import { apiFetch } from "@/api/client";
import type { BoundingBox } from "@/processors/gpx/computeBoundingBox";

export interface ElevationResponse {
  results: {
    elevation: number;
    location: {
      lat: number;
      lng: number;
    };
    dataset: string;
  }[];
  status: string;
}

export interface TerrainBatch {
  batchIndex: number;
  startRow: number;
  endRow: number;
  data: Float32Array;
  progress: number;
}

export async function fetchTerrainBatch(
  bbox: BoundingBox,
  resolution: number,
  batchIndex: number,
  rowsPerBatch: number
): Promise<TerrainBatch> {
  const startRow = batchIndex * rowsPerBatch;
  const endRow = Math.min(startRow + rowsPerBatch, resolution);
  
  const points: { lat: number; lng: number }[] = [];
  const latRange = bbox.maxLat - bbox.minLat;
  const lonRange = bbox.maxLon - bbox.minLon;
  
  for (let row = startRow; row < endRow; row++) {
    const lat = bbox.maxLat - (row * latRange / (resolution - 1));
    for (let col = 0; col < resolution; col++) {
      const lng = bbox.minLon + (col * lonRange / (resolution - 1));
      points.push({ lat, lng });
    }
  }
  
  const CHUNK_SIZE = 100;
  const chunks: { lat: number; lng: number }[][] = [];
  for (let i = 0; i < points.length; i += CHUNK_SIZE) {
    chunks.push(points.slice(i, i + CHUNK_SIZE));
  }
  
  const batchData = new Float32Array(points.length);
  
  for (let chunkIdx = 0; chunkIdx < chunks.length; chunkIdx++) {
    const chunk = chunks[chunkIdx];
    const locations = chunk.map(p => `${p.lat},${p.lng}`).join('|');
    
    try {
      const response = await apiFetch<ElevationResponse>("/v1/test-dataset", {
        method: "POST",
        data: {
          locations,
          interpolation: "cubic"
        },
        suppressToastOn: [400, 429, 500]
      });
      
      const offset = chunkIdx * CHUNK_SIZE;
      response.results.forEach((res, idx) => {
        if (offset + idx < batchData.length) {
          batchData[offset + idx] = res.elevation || 0;
        }
      });
    } catch (error) {
      console.error(`Chunk ${chunkIdx} failed`, error);
    }
  }
  
  const totalBatches = Math.ceil(resolution / rowsPerBatch);
  
  return {
    batchIndex,
    startRow,
    endRow,
    data: batchData,
    progress: (batchIndex + 1) / totalBatches
  };
}
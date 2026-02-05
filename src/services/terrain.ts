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

export const terrainService = {
  async fetchElevation(bbox: BoundingBox, resolution: number = 128): Promise<{ data: Float32Array }> {
    // 1. Generate all coordinate points for the grid
    const allPoints: { lat: number; lng: number }[] = [];
    const latRange = bbox.maxLat - bbox.minLat;
    const lonRange = bbox.maxLon - bbox.minLon;

    for (let i = 0; i < resolution; i++) {
      const lat = bbox.maxLat - (i * latRange / (resolution - 1));
      for (let j = 0; j < resolution; j++) {
        const lng = bbox.minLon + (j * lonRange / (resolution - 1));
        allPoints.push({ lat, lng });
      }
    }

    // 2. Prepare Batches (Max 100 per request as per Open Topo Data limits)
    const BATCH_SIZE = 100;
    const batches: { lat: number; lng: number }[][] = [];
    for (let i = 0; i < allPoints.length; i += BATCH_SIZE) {
      batches.push(allPoints.slice(i, i + BATCH_SIZE));
    }

    // 3. Initialize Output Array
    const finalElevationData = new Float32Array(allPoints.length);

    // 4. Define Worker for Concurrency Pool
    // This allows us to run ~5 requests in parallel, rather than 160+ at once or 1 at a time.
    const processBatch = async (batch: { lat: number; lng: number }[], batchIndex: number) => {
      const locations = batch.map(p => `${p.lat},${p.lng}`).join('|');
      
      try {
        const response = await apiFetch<ElevationResponse>("/v1/test-dataset", {
          method: "POST",
          data: {
            locations,
            interpolation: "cubic"
          },
          // We handle errors internally to avoid spamming toasts if one batch fails
          suppressToastOn: [400, 429, 500] 
        });

        // Map results back to the specific slice of the final array
        const startIndex = batchIndex * BATCH_SIZE;
        response.results.forEach((res, idx) => {
          // Safety check to ensure we don't overflow
          if (startIndex + idx < finalElevationData.length) {
            finalElevationData[startIndex + idx] = res.elevation || 0;
          }
        });
      } catch (error) {
        console.error(`Batch ${batchIndex} failed`, error);
        // Failed batches remain 0 (sea level/flat)
      }
    };

    // 5. Execute with Concurrency Limit (Pool Size: 6)
    const CONCURRENCY = 6;
    const queue = batches.map((batch, index) => ({ batch, index }));
    
    const worker = async () => {
      while (queue.length > 0) {
        const { batch, index } = queue.shift()!;
        await processBatch(batch, index);
      }
    };

    // Start workers
    const workers = Array(Math.min(batches.length, CONCURRENCY))
      .fill(null)
      .map(() => worker());

    await Promise.all(workers);

    return { data: finalElevationData };
  }
};
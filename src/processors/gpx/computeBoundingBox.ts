import type { GeoPoint } from "../projection/coordinateTransform";

export interface BoundingBox {
  minLat: number;
  maxLat: number;
  minLon: number;
  maxLon: number;
  centerLat: number;
  centerLon: number;
}

export function computeBoundingBox(points: GeoPoint[], paddingPercent = 0.1): BoundingBox {
  if (points.length === 0) throw new Error("No points provided");

  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLon = Infinity;
  let maxLon = -Infinity;

  for (const p of points) {
    if (p.lat < minLat) minLat = p.lat;
    if (p.lat > maxLat) maxLat = p.lat;
    if (p.lon < minLon) minLon = p.lon;
    if (p.lon > maxLon) maxLon = p.lon;
  }

  const latSpan = maxLat - minLat;
  const lonSpan = maxLon - minLon;

  // Apply padding
  minLat -= latSpan * paddingPercent;
  maxLat += latSpan * paddingPercent;
  minLon -= lonSpan * paddingPercent;
  maxLon += lonSpan * paddingPercent;

  return {
    minLat,
    maxLat,
    minLon,
    maxLon,
    centerLat: (minLat + maxLat) / 2,
    centerLon: (minLon + maxLon) / 2,
  };
}
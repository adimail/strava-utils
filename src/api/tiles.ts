import { VectorTile } from "@mapbox/vector-tile";
import Pbf from "pbf";

const TILE_SERVER_URL = ""; 

export interface TileCoordinate {
  x: number;
  y: number;
  z: number;
}

/**
 * Converts Lat/Lon to Tile X/Y/Z (Slippy Map Tiling)
 */
export function latLngToTile(lat: number, lng: number, zoom: number): TileCoordinate {
  const x = Math.floor(((lng + 180) / 360) * Math.pow(2, zoom));
  const y = Math.floor(
    ((1 - Math.log(Math.tan((lat * Math.PI) / 180) + 1 / Math.cos((lat * Math.PI) / 180)) / Math.PI) / 2) *
      Math.pow(2, zoom)
  );
  return { x, y, z: zoom };
}

/**
 * Converts MVT Local Coordinates (0-4096) within a specific tile to WGS84 Lat/Lon
 */
export function tileLocalToGeo(tx: number, ty: number, lx: number, ly: number, z: number, extent: number = 4096) {
  const n = Math.pow(2, z);
  const lon = (tx + lx / extent) / n * 360 - 180;
  
  // Inverse Mercator
  const y2 = 180 - (ty + ly / extent) * 360 / n;
  const lat = 360 / Math.PI * Math.atan(Math.exp(y2 * Math.PI / 180)) - 90;
  
  return { lat, lon };
}

export async function fetchVectorTile(z: number, x: number, y: number): Promise<VectorTile> {
  // Matches Tegola capabilities: /maps/:map_name/:z/:x/:y.pbf
  const url = `${TILE_SERVER_URL}/maps/maharashtra/${z}/${x}/${y}.pbf`;
  
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Tile ${z}/${x}/${y} not found`);
  }

  const arrayBuffer = await response.arrayBuffer();
  return new VectorTile(new Pbf(arrayBuffer));
}
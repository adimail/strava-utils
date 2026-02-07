import VectorTile from "@mapbox/vector-tile";
import Pbf from "pbf";

// Leave empty to use relative paths (handled by Proxy in Dev, Nginx in Prod)
const TILE_SERVER_URL = "";

export interface TileCoordinate {
  x: number;
  y: number;
  z: number;
}

export function latLngToTile(
  lat: number,
  lng: number,
  zoom: number,
): TileCoordinate {
  const x = Math.floor(((lng + 180) / 360) * Math.pow(2, zoom));
  const y = Math.floor(
    ((1 -
      Math.log(
        Math.tan((lat * Math.PI) / 180) + 1 / Math.cos((lat * Math.PI) / 180),
      ) /
        Math.PI) /
      2) *
      Math.pow(2, zoom),
  );
  return { x, y, z: zoom };
}

export async function fetchVectorTile(
  z: number,
  x: number,
  y: number,
): Promise<VectorTile> {
  const url = `${TILE_SERVER_URL}/maps/maharashtra/${z}/${x}/${y}.pbf`;

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to fetch tile: ${response.statusText}`);
  }

  const arrayBuffer = await response.arrayBuffer();
  return new VectorTile(new Pbf(arrayBuffer));
}

// ... rest of the file (RoadFeature interfaces etc) stays the same
export interface RoadFeature {
  id: number;
  type: string;
  name?: string;
  geometry: { x: number; y: number }[][];
}

export interface WaterFeature {
  id: number;
  name?: string;
  geometry: { x: number; y: number }[][];
}

export async function getMapFeaturesForLocation(
  lat: number,
  lng: number,
  zoom: number = 14,
) {
  const { x, y, z } = latLngToTile(lat, lng, zoom);
  const tile = await fetchVectorTile(z, x, y);

  const roads: RoadFeature[] = [];
  const water: WaterFeature[] = [];
  const landuse: any[] = [];

  // Parse transportation layer
  if (tile.layers.transportation) {
    const layer = tile.layers.transportation;
    for (let i = 0; i < layer.length; i++) {
      const feature = layer.feature(i);
      roads.push({
        id: feature.properties.osm_id,
        type: feature.properties.highway,
        name: feature.properties.name,
        geometry: feature.loadGeometry(),
      });
    }
  }

  // Parse water layer
  if (tile.layers.water) {
    const layer = tile.layers.water;
    for (let i = 0; i < layer.length; i++) {
      const feature = layer.feature(i);
      water.push({
        id: feature.properties.osm_id,
        name: feature.properties.name,
        geometry: feature.loadGeometry(),
      });
    }
  }

  // Parse landuse layer
  if (tile.layers.landuse) {
    const layer = tile.layers.landuse;
    for (let i = 0; i < layer.length; i++) {
      const feature = layer.feature(i);
      landuse.push({
        id: feature.properties.osm_id,
        type: feature.properties.landuse || feature.properties.natural,
        name: feature.properties.name,
        geometry: feature.loadGeometry(),
      });
    }
  }

  return { roads, water, landuse };
}

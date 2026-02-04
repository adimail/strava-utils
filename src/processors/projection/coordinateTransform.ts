import proj4 from "proj4";

// We use a dynamic projection based on the center of the dataset
// to keep Three.js coordinates small (near 0,0,0) to prevent floating point jitter.

export interface GeoPoint {
  lat: number;
  lon: number;
  ele?: number;
}

export interface CartesianPoint {
  x: number;
  y: number;
  z: number;
}

export class ProjectionSystem {
  private converter: proj4.Converter;
  private center: CartesianPoint;

  constructor(centerLat: number, centerLon: number) {
    // WGS84 (GPS) -> Pseudo-Mercator (Web Mapping)
    // In a real GIS app, we might use UTM zones.
    this.converter = proj4("EPSG:4326", "EPSG:3857");
    
    const [cx, cy] = this.converter.forward([centerLon, centerLat]);
    this.center = { x: cx, y: cy, z: 0 };
  }

  toCartesian(point: GeoPoint): CartesianPoint {
    const [x, y] = this.converter.forward([point.lon, point.lat]);
    return {
      x: x - this.center.x, // Normalize to origin
      y: y - this.center.y, // Normalize to origin
      z: point.ele || 0,
    };
  }

  // Helper to get raw meters for determining dimensions
  projectRaw(point: GeoPoint): [number, number] {
    return this.converter.forward([point.lon, point.lat]);
  }
}
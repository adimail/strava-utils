import proj4 from "proj4";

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
  public centerMeters: { x: number; y: number };

  constructor(centerLat: number, centerLon: number) {
    // WGS84 to Web Mercator (Meters)
    this.converter = proj4("EPSG:4326", "EPSG:3857");
    
    const [cx, cy] = this.converter.forward([centerLon, centerLat]);
    this.centerMeters = { x: cx, y: cy };
  }

  /**
   * Converts Lat/Lon to Local Scene Coordinates
   * Returns: 
   * x: Easting (Meters from center)
   * y: Northing (Meters from center)
   * z: Raw Elevation (Meters)
   */
  toCartesian(point: GeoPoint): CartesianPoint {
    const [x, y] = this.converter.forward([point.lon, point.lat]);
    return {
      x: x - this.centerMeters.x,
      y: y - this.centerMeters.y,
      z: point.ele || 0,
    };
  }

  /**
   * Translates local scene coordinates back to Projected Meters (for calculations)
   */
  localToProjected(x: number, y: number): [number, number] {
    return [x + this.centerMeters.x, y + this.centerMeters.y];
  }
}
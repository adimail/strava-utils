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

/**
 * FIXED VERSION: Adds inverse projection (Cartesian → Lat/Lon)
 * This allows converting grid positions back to geographic coordinates
 */
export class ProjectionSystem {
  private converter: proj4.Converter;
  private inverseConverter: proj4.Converter;
  public centerMeters: { x: number; y: number };
  public utmZone: number;

  constructor(centerLat: number, centerLon: number) {
    // Determine UTM Zone
    this.utmZone = Math.floor((centerLon + 180) / 6) + 1;
    const hemisphere = centerLat >= 0 ? "north" : "south";
    
    // Define UTM Projection string (WGS84 Datum)
    const utmDef = `+proj=utm +zone=${this.utmZone} +${hemisphere} +datum=WGS84 +units=m +no_defs`;
    
    // Forward: WGS84 → UTM
    this.converter = proj4("EPSG:4326", utmDef);
    
    // Inverse: UTM → WGS84
    this.inverseConverter = proj4(utmDef, "EPSG:4326");
    
    // Set Fixed Local Origin
    const [cx, cy] = this.converter.forward([centerLon, centerLat]);
    this.centerMeters = { x: cx, y: cy };
  }

  /**
   * Converts Lat/Lon to Local Scene Coordinates (Meters)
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
   * NEW: Converts Local Scene Coordinates back to Lat/Lon
   * @param x - Scene X coordinate (meters from origin)
   * @param y - Scene Y coordinate (meters from origin)
   * @returns Geographic coordinates
   */
  toGeographic(x: number, y: number): { lat: number; lon: number } {
    // Convert from local coordinates to absolute UTM
    const utmX = x + this.centerMeters.x;
    const utmY = y + this.centerMeters.y;
    
    // Convert UTM back to lat/lon
    const [lon, lat] = this.inverseConverter.forward([utmX, utmY]);
    
    return { lat, lon };
  }
}
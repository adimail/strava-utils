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
  public utmZone: number;

  constructor(centerLat: number, centerLon: number) {
    // 1. Determine UTM Zone
    this.utmZone = Math.floor((centerLon + 180) / 6) + 1;
    const hemisphere = centerLat >= 0 ? "north" : "south";
    
    // 2. Define UTM Projection string (WGS84 Datum)
    // This ensures 1 unit = 1 meter without Mercator distortion
    const utmDef = `+proj=utm +zone=${this.utmZone} +${hemisphere} +datum=WGS84 +units=m +no_defs`;
    
    this.converter = proj4("EPSG:4326", utmDef);
    
    // 3. Set Fixed Local Origin
    // All coordinates in the scene will be relative to this point (0,0,0)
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
}
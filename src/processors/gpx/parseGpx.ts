import { gpx } from "@tmcw/togeojson";

export interface ParsedTrack {
  points: { lat: number; lon: number; ele: number }[];
  name?: string;
}

export async function parseGpx(rawXml: string): Promise<ParsedTrack> {
  const xmlDoc = new DOMParser().parseFromString(rawXml, "text/xml");

  const geoJson = gpx(xmlDoc);

  const trackFeature = geoJson.features.find(
    (f) =>
      f.geometry &&
      (f.geometry.type === "LineString" ||
        f.geometry.type === "MultiLineString")
  );

  if (!trackFeature) {
    throw new Error("No valid track found in GPX file.");
  }

  let coords: number[][] = [];

  if (trackFeature.geometry.type === "LineString") {
    coords = trackFeature.geometry.coordinates as number[][];
  } else {
    coords = (
      trackFeature.geometry.coordinates as number[][][]
    ).flat();
  }

  const points = coords.map((c) => ({
    lon: c[0],
    lat: c[1],
    ele: c[2] ?? 0,
  }));

  return {
    points,
    name: trackFeature.properties?.name ?? "Untitled Track",
  };
}

import { gunzipSync } from "fflate";
import { parseFit } from "./fit";
import type { ParsedActivity, Track } from "./types";

export class ParseError extends Error {}

export interface RawPoint {
  lat: number;
  lon: number;
  ele: number;
  time: number;
  hr: number;
}

export const ACCEPTED_EXTENSIONS = [".gpx", ".tcx", ".fit", ".kml", ".geojson", ".json", ".gz"];

/** Parse any supported activity file. `.gz` (Strava bulk export) is unwrapped. */
export function parseActivity(bytes: Uint8Array, filename: string): ParsedActivity {
  let name = filename.replace(/^.*[\\/]/, "");
  if (bytes[0] === 0x1f && bytes[1] === 0x8b) {
    try {
      bytes = gunzipSync(bytes);
    } catch {
      throw new ParseError("This .gz file is damaged and could not be unpacked.");
    }
    name = name.replace(/\.gz$/i, "");
  }
  if (bytes.length === 0) throw new ParseError("This file is empty.");
  const fallback = prettify(name.replace(/\.(gpx|tcx|fit|kml|geojson|json)$/i, "")) || "Untitled route";

  if (bytes[8] === 0x2e && bytes[9] === 0x46 && bytes[10] === 0x49 && bytes[11] === 0x54) {
    const fit = parseFit(bytes);
    return finish(fit.segments, fallback, fit.sport);
  }

  const text = decodeText(bytes);
  if (/<(?:\w+:)?gpx[\s>]/i.test(text)) return parseGpx(text, fallback);
  if (/<(?:\w+:)?TrainingCenterDatabase[\s>]/i.test(text)) return parseTcx(text, fallback);
  if (/<(?:\w+:)?kml[\s>]/i.test(text)) return parseKml(text, fallback);
  if (/^\s*[{[]/.test(text)) return parseGeoJson(text, fallback);
  throw new ParseError("Unrecognised file. Use GPX, TCX, FIT, KML or GeoJSON.");
}

function decodeText(bytes: Uint8Array): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder("utf-16le").decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder("utf-16be").decode(bytes);
  return new TextDecoder().decode(bytes);
}

const prettify = (s: string) => s.replace(/[_]+/g, " ").replace(/\s+/g, " ").trim();

function unescapeXml(s: string): string {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'").replace(/&amp;/g, "&")
    .trim();
}

/** First text content of <tag>, ignoring any namespace prefix. */
function tag(xml: string, name: string): string | null {
  const m = new RegExp(`<(?:[\\w.-]+:)?${name}(?:\\s[^>]*)?>([\\s\\S]*?)</(?:[\\w.-]+:)?${name}\\s*>`, "i").exec(xml);
  return m ? unescapeXml(m[1]) : null;
}

const num = (s: string | null | undefined) => (s == null || s === "" ? NaN : Number(s));
const seconds = (s: string | null) => (s ? Date.parse(s) / 1000 : NaN);

const ELE_RE = /<(?:[\w.-]+:)?ele\s*>\s*([^<]*)</i;
const TIME_RE = /<(?:[\w.-]+:)?time\s*>\s*([^<]*)</i;
const HR_RE = /<(?:[\w.-]+:)?(?:hr|heartrate)\s*>\s*([^<]*)</i;

function parseGpx(text: string, fallback: string): ParsedActivity {
  const clean = text.replace(/<!--[\s\S]*?-->/g, "");
  const points = (xml: string, el: string): RawPoint[] => {
    // Self-closing and full elements; attributes may come in any order.
    const re = new RegExp(
      `<(?:[\\w.-]+:)?${el}\\b([^>]*?)(?:/>|>([\\s\\S]*?)</(?:[\\w.-]+:)?${el}\\s*>)`, "gi");
    const out: RawPoint[] = [];
    for (let m = re.exec(xml); m; m = re.exec(xml)) {
      const body = m[2] ?? "";
      out.push({
        lat: num(/\blat\s*=\s*["']([^"']+)/i.exec(m[1])?.[1]),
        lon: num(/\blon\s*=\s*["']([^"']+)/i.exec(m[1])?.[1]),
        ele: num(ELE_RE.exec(body)?.[1]),
        time: seconds(TIME_RE.exec(body)?.[1] ?? null),
        hr: num(HR_RE.exec(body)?.[1]),
      });
    }
    return out;
  };
  const split = (el: string) =>
    clean.split(new RegExp(`<(?:[\\w.-]+:)?${el}(?:\\s[^>]*)?>`, "i")).slice(1);

  let segments = split("trkseg").map((s) => points(s, "trkpt"));
  if (!segments.some((s) => s.length)) segments = split("rte").map((s) => points(s, "rtept"));
  if (!segments.some((s) => s.length)) segments = [points(clean, "wpt")];

  const trk = /<(?:[\w.-]+:)?(?:trk|rte)[\s>][\s\S]*/i.exec(clean)?.[0];
  // Look for a name only in the track header, never inside a point.
  const head = trk?.split(/<(?:[\w.-]+:)?(?:trkseg|rtept)[\s>]/i)[0];
  const name = (head && tag(head + "</x>", "name")) || tag(/<(?:\w+:)?metadata[\s\S]*?<\/(?:\w+:)?metadata>/i.exec(clean)?.[0] ?? "", "name");
  return finish(segments, name || fallback, head ? tag(head, "type") : null);
}

function parseTcx(text: string, fallback: string): ParsedActivity {
  const segments = text.split(/<(?:\w+:)?Track(?:\s[^>]*)?>/).slice(1).map((trk) => {
    const out: RawPoint[] = [];
    const re = /<(?:\w+:)?Trackpoint(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?Trackpoint>/g;
    for (let m = re.exec(trk); m; m = re.exec(trk)) {
      const b = m[1];
      if (!b.includes("LatitudeDegrees")) continue;
      out.push({
        lat: num(tag(b, "LatitudeDegrees")),
        lon: num(tag(b, "LongitudeDegrees")),
        ele: num(tag(b, "AltitudeMeters")),
        time: seconds(tag(b, "Time")),
        hr: num(/HeartRateBpm[^>]*>\s*<(?:\w+:)?Value>\s*(\d+)/.exec(b)?.[1]),
      });
    }
    return out;
  });
  const sport = /<(?:\w+:)?Activity\s[^>]*Sport="([^"]+)"/.exec(text)?.[1] ?? null;
  return finish(segments, tag(text, "Notes") || fallback, sport);
}

function parseKml(text: string, fallback: string): ParsedActivity {
  const segments: RawPoint[][] = [];
  // gx:Track carries time; plain LineStrings do not.
  for (const m of text.matchAll(/<gx:Track[\s>][\s\S]*?<\/gx:Track>/g)) {
    const when = [...m[0].matchAll(/<when>([^<]*)</g)].map((w) => seconds(w[1].trim()));
    segments.push([...m[0].matchAll(/<gx:coord>([^<]*)</g)].map((c, i) => {
      const [lon, lat, ele] = c[1].trim().split(/\s+/).map(Number);
      return { lat, lon, ele: ele ?? NaN, time: when[i] ?? NaN, hr: NaN };
    }));
  }
  if (!segments.length)
    for (const m of text.matchAll(/<LineString[\s>][\s\S]*?<coordinates>([\s\S]*?)<\/coordinates>/g))
      segments.push(m[1].trim().split(/\s+/).map((c) => {
        const [lon, lat, ele] = c.split(",").map(Number);
        // Google Earth writes 0 for "clamped to ground", which means unknown.
        return { lat, lon, ele: ele ? ele : NaN, time: NaN, hr: NaN };
      }));
  return finish(segments, tag(text, "name") || fallback, null);
}

function parseGeoJson(text: string, fallback: string): ParsedActivity {
  let root: any;
  try {
    root = JSON.parse(text);
  } catch {
    throw new ParseError("This JSON file is malformed.");
  }
  const segments: RawPoint[][] = [];
  let name: string | null = null;
  const line = (c: number[][]) =>
    segments.push(c.map(([lon, lat, ele]) => ({ lat, lon, ele: ele ?? NaN, time: NaN, hr: NaN })));
  const walk = (g: any) => {
    if (!g || typeof g !== "object") return;
    if (g.type === "FeatureCollection") g.features?.forEach(walk);
    else if (g.type === "Feature") {
      if (/LineString/.test(g.geometry?.type ?? "")) name ??= g.properties?.name ?? null;
      walk(g.geometry);
    } else if (g.type === "GeometryCollection") g.geometries?.forEach(walk);
    else if (g.type === "LineString") line(g.coordinates);
    else if (g.type === "MultiLineString") g.coordinates.forEach(line);
  };
  walk(root);
  return finish(segments, name || fallback, null);
}

/** Validate, drop junk fixes, and pack into typed arrays. */
export function finish(raw: RawPoint[][], name: string, sport: string | null): ParsedActivity {
  const segs: RawPoint[][] = [];
  for (const s of raw) {
    const kept: RawPoint[] = [];
    for (const p of s) {
      if (!(Math.abs(p.lat) <= 85) || !(Math.abs(p.lon) <= 180)) continue;
      if (p.lat === 0 && p.lon === 0) continue; // devices write 0,0 before a fix
      const q = kept[kept.length - 1];
      if (q && q.lat === p.lat && q.lon === p.lon && !(p.time > q.time)) continue;
      kept.push(p);
    }
    if (kept.length > 1) segs.push(kept);
  }
  const n = segs.reduce((a, s) => a + s.length, 0);
  if (n < 2)
    throw new ParseError("No GPS route in this file. Indoor and treadmill activities have no location data.");
  const track: Track = {
    lat: new Float64Array(n),
    lon: new Float64Array(n),
    ele: new Float32Array(n),
    time: new Float64Array(n),
    hr: new Float32Array(n),
    segments: [],
  };
  let i = 0;
  for (const s of segs) {
    track.segments.push(i);
    for (const p of s) {
      track.lat[i] = p.lat;
      track.lon[i] = p.lon;
      track.ele[i] = p.ele > -500 && p.ele < 9000 ? p.ele : NaN;
      track.time[i] = p.time;
      track.hr[i] = p.hr > 0 ? p.hr : NaN;
      i++;
    }
  }
  return { name: name.slice(0, 120), sport: sport?.trim() || null, track };
}

import { zlibSync } from "fflate";
import type { Dem, Series, Track } from "../types";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const ok = (v: number) => !Number.isNaN(v);
const iso = (t: number) => new Date(t * 1000).toISOString();

function* segments(t: Track): Generator<[number, number]> {
  for (let s = 0; s < t.segments.length; s++) yield [t.segments[s], t.segments[s + 1] ?? t.lat.length];
}

export function toGpx(name: string, t: Track, s: Series): string {
  const out = [`<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Topographer" xmlns="http://www.topografix.com/GPX/1/1" xmlns:gpxtpx="http://www.garmin.com/xmlschemas/TrackPointExtension/v1">\n<trk><name>${esc(name)}</name>\n`];
  for (const [a, b] of segments(t)) {
    out.push("<trkseg>\n");
    for (let i = a; i < b; i++)
      out.push(
        `<trkpt lat="${t.lat[i].toFixed(7)}" lon="${t.lon[i].toFixed(7)}"><ele>${s.ele[i].toFixed(1)}</ele>`,
        ok(t.time[i]) ? `<time>${iso(t.time[i])}</time>` : "",
        ok(t.hr[i]) ? `<extensions><gpxtpx:TrackPointExtension><gpxtpx:hr>${t.hr[i]}</gpxtpx:hr></gpxtpx:TrackPointExtension></extensions>` : "",
        "</trkpt>\n",
      );
    out.push("</trkseg>\n");
  }
  out.push("</trk></gpx>\n");
  return out.join("");
}

export function toGeoJson(name: string, t: Track, s: Series): string {
  const lines = [...segments(t)].map(([a, b]) =>
    Array.from({ length: b - a }, (_, k) => [+t.lon[a + k].toFixed(7), +t.lat[a + k].toFixed(7), +s.ele[a + k].toFixed(1)]));
  return JSON.stringify({
    type: "FeatureCollection",
    features: [{
      type: "Feature",
      properties: { name, distance_m: Math.round(s.dist[s.dist.length - 1]) },
      geometry: lines.length === 1 ? { type: "LineString", coordinates: lines[0] } : { type: "MultiLineString", coordinates: lines },
    }],
  });
}

export function toKml(name: string, t: Track, s: Series, color: string): string {
  const bgr = `ff${color.slice(5, 7)}${color.slice(3, 5)}${color.slice(1, 3)}`;
  const lines = [...segments(t)].map(([a, b]) => {
    const c: string[] = [];
    for (let i = a; i < b; i++) c.push(`${t.lon[i].toFixed(7)},${t.lat[i].toFixed(7)},${s.ele[i].toFixed(1)}`);
    return `<LineString><tessellate>1</tessellate><altitudeMode>clampToGround</altitudeMode><coordinates>${c.join(" ")}</coordinates></LineString>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>${esc(name)}</name><Placemark><name>${esc(name)}</name><Style><LineStyle><color>${bgr}</color><width>4</width></LineStyle></Style><MultiGeometry>${lines.join("")}</MultiGeometry></Placemark></Document></kml>\n`;
}

export function toCsv(t: Track, s: Series): string {
  const rows = ["segment,latitude,longitude,elevation_m,distance_m,grade_pct,time,speed_kmh,heart_rate"];
  let seg = 0;
  for (const [a, b] of segments(t)) {
    seg++;
    for (let i = a; i < b; i++)
      rows.push([
        seg, t.lat[i].toFixed(7), t.lon[i].toFixed(7), s.ele[i].toFixed(1), s.dist[i].toFixed(1), s.grade[i].toFixed(1),
        ok(t.time[i]) ? iso(t.time[i]) : "", s.speed ? (s.speed[i] * 3.6).toFixed(1) : "", ok(t.hr[i]) ? t.hr[i] : "",
      ].join(","));
  }
  return rows.join("\n") + "\n";
}

/** 16-bit greyscale PNG: black is the lowest point, white the highest. */
export function toHeightmap(d: Dem): Uint8Array {
  const row = d.cols * 2 + 1, raw = new Uint8Array(row * d.rows);
  const range = d.max - d.min || 1;
  for (let r = 0; r < d.rows; r++)
    for (let c = 0; c < d.cols; c++) {
      const v = Math.round(((d.data[r * d.cols + c] - d.min) / range) * 65535);
      raw[r * row + 1 + c * 2] = v >> 8;
      raw[r * row + 2 + c * 2] = v & 255;
    }
  const head = new Uint8Array(13), hv = new DataView(head.buffer);
  hv.setUint32(0, d.cols);
  hv.setUint32(4, d.rows);
  head.set([16, 0, 0, 0, 0], 8);
  const parts = [Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10), chunk("IHDR", head), chunk("IDAT", zlibSync(raw, { level: 6 })), chunk("IEND", new Uint8Array())];
  const out = new Uint8Array(parts.reduce((a, p) => a + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

const CRC = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n;
});

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(data.length + 12), v = new DataView(out.buffer);
  v.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  let c = 0xffffffff;
  for (let i = 4; i < 8 + data.length; i++) c = CRC[(c ^ out[i]) & 255] ^ (c >>> 8);
  v.setUint32(8 + data.length, (c ^ 0xffffffff) >>> 0);
  return out;
}

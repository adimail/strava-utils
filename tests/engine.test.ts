import { describe, expect, test } from "bun:test";
import { gzipSync, strFromU8, strToU8, unzipSync } from "fflate";
import { readFileSync } from "node:fs";
import { inflateSync } from "node:zlib";
import { decodeTerrarium, loadDem, sampleDem } from "../src/engine/dem";
import { toCsv, toGeoJson, toGpx, toHeightmap, toKml } from "../src/engine/export/data";
import { type Part, solidify, to3mf, toGlb, toObj, toPly, toStl, toStlParts } from "../src/engine/export/solids";
import { contourInterval, contourSvg, isolines, profileSvg, routeSvg } from "../src/engine/export/vector";
import { clipLine, clipRing, fitRegion, forward, fromTile, haversine, inverse, projection, shapeOutline, toTile } from "../src/engine/geo";
import { addPrism, bake, Builder, coverageSolid, type BakeParams } from "../src/engine/mesh";
import { buildBuildings, buildLabels, buildPins, buildPlate, buildRoads, buildRoute, buildSurface, buildTerrain, trackToModel } from "../src/engine/model";
import { parseActivity } from "../src/engine/parse";
import { computeSeries, computeStats } from "../src/engine/stats";
import type { Dem, LayerGeometry, MapFeatures, Region, Shape } from "../src/engine/types";

const SHAPES: Shape[] = ["rectangle", "square", "circle", "hexagon"];
const P: BakeParams = { base: 5, verticalScale: 2, raise: 1 };
const gpx = (pts: string, head = "") =>
  strToU8(`<?xml version="1.0"?><gpx version="1.1"><trk>${head}<trkseg>${pts}</trkseg></trk></gpx>`);

/** Every directed edge must be matched by its reverse, and volume positive. */
function checkSolid(g: LayerGeometry, p = P) {
  const pos = bake(g, p);
  const edges = new Map<number, number>();
  let volume = 0, degenerate = 0;
  for (let i = 0; i < g.index.length; i += 3) {
    const t = [g.index[i], g.index[i + 1], g.index[i + 2]];
    for (let k = 0; k < 3; k++) {
      const a = t[k], b = t[(k + 1) % 3];
      if (a === b) degenerate++;
      const key = Math.min(a, b) * 2 ** 26 + Math.max(a, b);
      edges.set(key, (edges.get(key) ?? 0) + (a < b ? 1 : -1));
    }
    const [a, b, c] = t.map((v) => [pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]]);
    volume += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
  }
  expect(degenerate).toBe(0);
  const open = [...edges.values()].filter((v) => v !== 0).length;
  expect(pos.some(Number.isNaN)).toBe(false);
  return { open, volume };
}

const hilly = (x: number, y: number) => 500 + 200 * Math.sin(x / 700) * Math.cos(y / 500) + x * 0.02;
const track = parseActivity(
  gpx(Array.from({ length: 300 }, (_, i) => {
    const a = (i / 300) * 5;
    return `<trkpt lat="${18.5 + 0.02 * Math.sin(a)}" lon="${73.8 + 0.015 * Math.cos(a * 0.9)}"><ele>${600 + 50 * Math.sin(a)}</ele><time>${new Date(1.7e12 + i * 5000).toISOString()}</time></trkpt>`;
  }).join("")), "ride.gpx").track;

function surface(shape: Shape, resolution = 64) {
  const region: Region = fitRegion(track.lat, track.lon, shape, 0.12);
  const cols = 200, rows = Math.round((200 * region.height) / region.width);
  const dem: Dem = { data: new Float32Array(cols * rows), cols, rows, width: region.width, height: region.height, min: 0, max: 0 };
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++)
      dem.data[r * cols + c] = hilly((c / (cols - 1) - 0.5) * region.width, (0.5 - r / (rows - 1)) * region.height);
  dem.min = Math.min(...dem.data);
  dem.max = Math.max(...dem.data);
  return buildSurface(region, dem, { size: 150, resolution, smoothing: 0.1, lowestRoutePoint: 600 });
}

describe("parsing", () => {
  test("gpx with entities, attribute order, self-closing points and heart rate", () => {
    const a = parseActivity(gpx(
      `<trkpt lon="73.1" lat="18.1"><ele>10.5</ele><time>2024-01-01T00:00:00Z</time><extensions><gpxtpx:TrackPointExtension><gpxtpx:hr>140</gpxtpx:hr></gpxtpx:TrackPointExtension></extensions></trkpt><trkpt lat='18.2' lon='73.2'/>`,
      "<name><![CDATA[Fort & <Hill>]]></name><type>hiking</type>"), "x.gpx");
    expect(a.name).toBe("Fort & <Hill>");
    expect(a.sport).toBe("hiking");
    expect([...a.track.lat]).toEqual([18.1, 18.2]);
    expect(a.track.ele[0]).toBe(10.5);
    expect(a.track.ele[1]).toBeNaN();
    expect(a.track.hr[0]).toBe(140);
    expect(a.track.time[0]).toBe(1704067200);
  });
  test("a point's name is not mistaken for the track's", () => {
    expect(parseActivity(gpx(`<trkpt lat="1" lon="1"><name>P1</name></trkpt><trkpt lat="2" lon="2"/>`), "my_ride.gpx").name).toBe("my ride");
  });
  test("routes, multiple segments, gzip and prefixed namespaces", () => {
    const r = parseActivity(strToU8(`<gpx><rte><name>R</name><rtept lat="1" lon="2"/><rtept lat="1.1" lon="2"/></rte></gpx>`), "r.gpx");
    expect([r.name, r.track.lat.length]).toEqual(["R", 2]);
    const s = parseActivity(strToU8(`<gpx><trk><trkseg><trkpt lat="1" lon="1"/><trkpt lat="1" lon="2"/></trkseg><trkseg><trkpt lat="3" lon="1"/><trkpt lat="3" lon="2"/></trkseg></trk></gpx>`), "s.gpx");
    expect(s.track.segments).toEqual([0, 2]);
    expect(parseActivity(gzipSync(gpx(`<trkpt lat="1" lon="1"/><trkpt lat="2" lon="2"/>`)), "a_b.gpx.gz").name).toBe("a b");
    expect(parseActivity(strToU8(`<g:gpx xmlns:g="x"><g:trk><g:trkseg><g:trkpt lat="1" lon="1"><g:ele>5</g:ele></g:trkpt><g:trkpt lat="2" lon="2"/></g:trkseg></g:trk></g:gpx>`), "n.gpx").track.ele[0]).toBe(5);
  });
  test("tcx, kml and geojson", () => {
    const tp = (a: number) => `<Trackpoint><Time>2024-01-01T00:00:0${a}Z</Time><Position><LatitudeDegrees>${a}</LatitudeDegrees><LongitudeDegrees>7</LongitudeDegrees></Position><AltitudeMeters>9</AltitudeMeters><HeartRateBpm><Value>120</Value></HeartRateBpm></Trackpoint>`;
    const t = parseActivity(strToU8(`<TrainingCenterDatabase><Activities><Activity Sport="Biking"><Lap><Track>${tp(1)}${tp(2)}</Track></Lap></Activity></Activities></TrainingCenterDatabase>`), "t.tcx");
    expect([t.sport, t.track.hr[0], t.track.ele[1]]).toEqual(["Biking", 120, 9]);
    const k = parseActivity(strToU8(`<kml xmlns="x"><Placemark><name>K</name><LineString><coordinates>7,45,100 7.1,45.1,110</coordinates></LineString></Placemark></kml>`), "k.kml");
    expect([k.name, k.track.lon[1], k.track.ele[1]]).toEqual(["K", 7.1, 110]);
    const g = parseActivity(strToU8(JSON.stringify({ type: "Feature", properties: { name: "G" }, geometry: { type: "LineString", coordinates: [[7, 45], [7.1, 45.2, 3]] } })), "g.geojson");
    expect([g.name, g.track.lat[1], g.track.ele[1]]).toEqual(["G", 45.2, 3]);
  });
  test("fit records with an invalid fix, and a truncated tail", () => {
    const semi = (d: number) => Math.round((d * 2 ** 31) / 180);
    const rec = (t: number, lat: number, lon: number, alt: number) => {
      const b = new DataView(new ArrayBuffer(15));
      b.setUint8(0, 0);
      b.setUint32(1, t, true);
      b.setInt32(5, lat, true);
      b.setInt32(9, lon, true);
      b.setUint16(13, (alt + 500) * 5, true);
      return [...new Uint8Array(b.buffer)];
    };
    const body = [0x40, 0, 0, 20, 0, 4, 253, 4, 0x86, 0, 4, 0x85, 1, 4, 0x85, 2, 2, 0x84,
      ...rec(1e9, 0x7fffffff, 0x7fffffff, 0), ...rec(1e9 + 1, semi(18.5), semi(73.8), 700), ...rec(1e9 + 2, semi(18.6), semi(-73.9), 710), 0, 1, 2];
    const head = new Uint8Array(14);
    head[0] = 14;
    new DataView(head.buffer).setUint32(4, body.length, true);
    head.set(strToU8(".FIT"), 8);
    const f = parseActivity(Uint8Array.from([...head, ...body, 0, 0]), "w.fit").track;
    expect(f.lat.length).toBe(2);
    expect(f.lon[1]).toBeCloseTo(-73.9, 5);
    expect(f.ele[0]).toBeCloseTo(700, 1);
    expect(f.time[0]).toBe(1e9 + 1 + 631065600);
  });
  test("helpful errors", () => {
    const fails = (b: Uint8Array) => { try { parseActivity(b, "x"); return ""; } catch (e) { return (e as Error).message; } };
    expect(fails(new Uint8Array())).toContain("empty");
    expect(fails(strToU8("hello"))).toContain("Unrecognised");
    expect(fails(gpx(""))).toContain("No GPS route");
    expect(fails(Uint8Array.of(0x1f, 0x8b, 1, 2))).toContain("damaged");
  });
});

describe("geometry", () => {
  test("projection round-trips and matches great-circle distance", () => {
    const p = projection(46, 7);
    const [x, y] = forward(p, 46.05, 7.08);
    const [lat, lon] = inverse(p, x, y);
    expect(lat).toBeCloseTo(46.05, 9);
    expect(lon).toBeCloseTo(7.08, 9);
    expect(Math.hypot(x, y) / haversine(46, 7, 46.05, 7.08)).toBeCloseTo(1, 2);
    const [tx, ty] = toTile(p, x, y, 12);
    expect(fromTile(p, tx, ty, 12)[0]).toBeCloseTo(x, 5);
    expect(fromTile(p, tx, ty, 12)[1]).toBeCloseTo(y, 5);
  });
  test("every shape contains the route, across the antimeridian too", () => {
    for (const lon of [track.lon, track.lon.map((l) => (l + 106.2 > 180 ? l + 106.2 - 360 : l + 106.2))])
      for (const shape of SHAPES) {
        const r = fitRegion(track.lat, lon, shape, 0.05);
        expect(r.width).toBeLessThan(20000);
        const xz = trackToModel({ lat: track.lat, lon }, r, 1);
        const outline = shapeOutline(shape).map(([a, b]) => [(a * r.width) / 2, (b * r.height) / 2] as [number, number]);
        const line = xz.map((v, i) => (i % 2 ? -v : v));
        expect(clipLine(line, outline).map((l) => l.length)).toEqual([line.length]);
      }
  });
  test("clipping keeps the inside", () => {
    const box = shapeOutline("square");
    expect(clipLine([-2, 0, 2, 0], box)).toEqual([[-1, 0, 1, 0]]);
    expect(clipLine([-2, 0, 2, 0, 2, 0.5, -2, 0.5], box).length).toBe(2);
    expect(clipRing([-9, -9, 9, -9, 9, 9, -9, 9], box).length).toBe(8);
    expect(clipRing([5, 5, 6, 5, 6, 6], box)).toEqual([]);
  });
});

describe("solids", () => {
  for (const shape of SHAPES)
    test(`${shape}: terrain, route, pins and plate are closed`, () => {
      const s = surface(shape);
      const terrain = checkSolid(buildTerrain(s));
      expect(terrain.open).toBe(0);
      const area = { rectangle: 1, square: 1, circle: Math.PI / 4, hexagon: (3 * Math.sqrt(3)) / 8 }[shape] * s.widthMm * s.heightMm;
      const mean = terrain.volume / area;
      expect(mean).toBeGreaterThan(5);
      expect(mean).toBeLessThan(5 + s.maxGround * 2);
      const route = buildRoute(s, track, 1.6);
      for (const g of [route.layer, buildPins(s, track, 1.6)]) {
        const c = checkSolid(g);
        expect(c.open).toBe(0);
        expect(c.volume).toBeGreaterThan(0);
      }
      expect(route.src.length * 4).toBe(route.layer.offset.length);
      const font = JSON.parse(readFileSync("public/fonts/Inter_Bold.json", "utf8"));
      const { plate, text } = buildPlate(s, font, "Sinhagad Fort", "12.4 km · 860 m");
      for (const g of [plate, text, buildLabels(s, font, [{ id: "1", text: "Bé8%", u: 0.1, v: 0.1, size: 6, rotation: 30 }])]) {
        const c = checkSolid(g);
        expect(c.open).toBe(0);
        expect(c.volume).toBeGreaterThan(0);
      }
    });
  test("the base sits flat on the bed at any setting", () => {
    const g = buildTerrain(surface("hexagon"));
    for (const p of [P, { base: 1, verticalScale: 8, raise: 3 }]) {
      const ys = bake(g, p).filter((_, i) => i % 3 === 1);
      expect(ys.reduce((a, b) => Math.min(a, b))).toBe(0);
    }
  });
  test("coverage solids are closed and cover the right area", () => {
    for (const shape of SHAPES) {
      const s = surface(shape);
      const cov = Float32Array.from(s.ground, (_, i) => 0.5 + (30 - Math.hypot(s.grid.xz[i * 2], s.grid.xz[i * 2 + 1])) / 10);
      const c = checkSolid(coverageSolid(s.grid, s.ground, cov), { base: 5, verticalScale: 0, raise: 0.5 });
      expect(c.open).toBe(0);
      expect(c.volume / (Math.PI * 900)).toBeCloseTo(1, 1);
      expect(checkSolid(coverageSolid(s.grid, s.ground, cov.fill(1))).open).toBe(0);
      expect(coverageSolid(s.grid, s.ground, cov.fill(0)).index.length).toBe(0);
    }
  });
  test("a prism with a hole has the right volume either way round", () => {
    const sq = (r: number) => [-r, -r, r, -r, r, r, -r, r];
    const rev = (a: number[]) => [a[0], a[1], a[6], a[7], a[4], a[5], a[2], a[3]];
    for (const outer of [sq(5), rev(sq(5))])
      for (const hole of [sq(2), rev(sq(2))]) {
        const b = new Builder();
        addPrism(b, [outer, hole], { ground: 0, offset: 3 }, { ground: 0, offset: -1 });
        const c = checkSolid(b.build());
        expect(c.open).toBe(0);
        expect(c.volume).toBeCloseTo((100 - 16) * 4, 3);
      }
  });
  test("roads and buildings", () => {
    const s = surface("circle");
    const f: MapFeatures = {
      water: [], greenery: [], waterways: [], peaks: [],
      roads: [{ line: Float32Array.of(-9000, 0, 9000, 100), rank: 0 }, { line: Float32Array.of(0, 0, 50, 50, 0, 0), rank: 1 }],
      buildings: [{ rings: [Float32Array.of(0, 0, 60, 0, 60, 60, 0, 60, 0, 0)], height: 20 }, { rings: [Float32Array.of(90000, 0, 90060, 0, 90060, 60)], height: 20 }],
    };
    for (const g of [buildRoads(s, f), buildBuildings(s, f)]) {
      const c = checkSolid(g);
      expect(c.open).toBe(0);
      expect(c.volume).toBeGreaterThan(0);
    }
  });
});

describe("elevation", () => {
  test("terrarium decoding", () => {
    expect([...decodeTerrarium(Uint8Array.of(128, 0, 0, 255, 131, 232, 128, 255))]).toEqual([0, 1000.5]);
  });
  test("tiles stitch seamlessly with north at the top", async () => {
    const region = fitRegion(track.lat, track.lon, "square", 0.1);
    const p = projection(region.lat0, region.lon0);
    const dem = await loadDem(region, async (z, tx, ty) => Float32Array.from({ length: 65536 }, (_, i) => {
      const [x, y] = fromTile(p, tx + ((i % 256) + 0.5) / 256, ty + (Math.floor(i / 256) + 0.5) / 256, z);
      return 1000 + x * 0.1 + y * 0.05;
    }));
    for (const [x, y] of [[0, 0], [1500, -900], [-2000, 2100]])
      expect(sampleDem(dem, x, y)).toBeCloseTo(1000 + x * 0.1 + y * 0.05, 0);
    await expect(loadDem(region, async () => null)).rejects.toThrow("connection");
  });
});

describe("stats", () => {
  test("distance, time and noise-proof climbing", () => {
    const pts = Array.from({ length: 200 }, (_, i) =>
      `<trkpt lat="${18 + i * 0.0001}" lon="73"><ele>${100 + i + (i % 2 ? 1 : -1)}</ele><time>${new Date(1.7e12 + i * 4000).toISOString()}</time></trkpt>`).join("");
    const t = parseActivity(gpx(pts), "a.gpx").track;
    const series = computeSeries(t), st = computeStats(t, series);
    expect(st.distance).toBeCloseTo(199 * 11.12, -1);
    expect(st.gain).toBeGreaterThan(185);
    expect(st.gain).toBeLessThan(205);
    expect(st.loss).toBeLessThan(5);
    expect(st.movingTime).toBe(796);
    expect(Math.abs(series.grade[100] - 9)).toBeLessThan(1);
    expect(series.speed![100]).toBeCloseTo(2.78, 1);
  });
  test("files without elevation use the terrain", () => {
    const t = parseActivity(gpx(`<trkpt lat="1" lon="1"/><trkpt lat="1.01" lon="1"/>`), "a.gpx").track;
    expect(computeStats(t, computeSeries(t, (i) => 100 + i * 50)).gain).toBe(50);
  });
});

describe("exports", () => {
  const s = surface("square");
  const parts: Part[] = [
    { name: "terrain", color: "#806040", layer: buildTerrain(s), bake: P },
    { name: "route", color: "#ffb020", layer: buildRoute(s, track, 1.6).layer, bake: P },
  ];
  parts[0].colors = new Float32Array(parts[0].layer.position.length).fill(0.5);
  const solids = solidify(parts);
  const faces = solids.reduce((a, b) => a + b.index.length / 3, 0);

  test("stl is the right size, in mm and Z up", () => {
    const b = toStl(solids), v = new DataView(b.buffer);
    const n = v.getUint32(80, true);
    expect(b.length).toBe(84 + n * 50);
    expect(n).toBeGreaterThan(faces * 0.99);
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (let i = 0; i < n; i++)
      for (let k = 0; k < 9; k++) {
        const x = v.getFloat32(84 + i * 50 + 12 + k * 4, true);
        lo[k % 3] = Math.min(lo[k % 3], x);
        hi[k % 3] = Math.max(hi[k % 3], x);
      }
    expect(hi[0] - lo[0]).toBeCloseTo(150, 3);
    expect(hi[1] - lo[1]).toBeCloseTo(150, 3);
    expect(lo[2]).toBe(0);
  });
  test("3mf, obj, ply, glb and split stl", () => {
    const m = unzipSync(to3mf(solids, `A & "B"`)), model = strFromU8(m["3D/3dmodel.model"]);
    expect(Object.keys(m)).toContain("[Content_Types].xml");
    expect(model.match(/<triangle /g)!.length).toBe(faces);
    expect(model).toContain('unit="millimeter"');
    expect(model).toContain("A &amp; &quot;B&quot;");
    const o = unzipSync(toObj(solids, "m"));
    expect(strFromU8(o["m.obj"]).match(/^f /gm)!.length).toBe(faces);
    expect(strFromU8(o["m.mtl"])).toContain("newmtl route");
    expect(Object.keys(unzipSync(toStlParts(solids)))).toEqual(["terrain.stl", "route.stl"]);
    const ply = toPly(solids);
    expect(strFromU8(ply.slice(0, 400))).toContain(`element face ${faces}`);
    const glb = toGlb(solids, "x"), v = new DataView(glb.buffer);
    expect([v.getUint32(0, true), v.getUint32(8, true)]).toEqual([0x46546c67, glb.length]);
    const json = JSON.parse(strFromU8(glb.slice(20, 20 + v.getUint32(12, true))));
    expect(json.nodes.length).toBe(2);
    expect(json.accessors[0].max[0]).toBeCloseTo(0.075, 5);
  });
  test("route files survive a round trip", () => {
    const series = computeSeries(track);
    for (const [text, file] of [[toGpx("A & B", track, series), "a.gpx"], [toGeoJson("A & B", track, series), "a.geojson"], [toKml("A & B", track, series, "#ffb020"), "a.kml"]]) {
      const back = parseActivity(strToU8(text), file);
      expect(back.name).toBe("A & B");
      expect(back.track.lat.length).toBe(track.lat.length);
      expect(back.track.lon[50]).toBeCloseTo(track.lon[50], 6);
    }
    expect(toCsv(track, series).trim().split("\n").length).toBe(301);
  });
  test("contours lie on their level and the svg is clean", () => {
    for (const l of isolines(s.dem, 520))
      for (let i = 0; i < l.length; i += 2)
        expect(sampleDem(s.dem, (l[i] / (s.dem.cols - 1) - 0.5) * s.dem.width, (0.5 - l[i + 1] / (s.dem.rows - 1)) * s.dem.height)).toBeCloseTo(520, 1);
    expect(contourInterval(480)).toBe(20);
    for (const svg of [contourSvg(s, track, { route: "#f00" }), routeSvg(s, track, "#f00"), profileSvg(computeSeries(track), "#f00")]) {
      expect(svg).not.toContain("NaN");
      expect(svg).not.toContain("Infinity");
    }
  });
  test("heightmap is a valid 16-bit png spanning the full range", () => {
    const png = toHeightmap(s.dem), v = new DataView(png.buffer);
    expect([v.getUint32(16), v.getUint32(20), png[24], png[25]]).toEqual([s.dem.cols, s.dem.rows, 16, 0]);
    const raw = inflateSync(png.slice(41, 41 + v.getUint32(33)));
    let hi = 0;
    for (let r = 0; r < s.dem.rows; r++) for (let c = 0; c < s.dem.cols; c++) hi = Math.max(hi, raw.readUInt16BE(r * (s.dem.cols * 2 + 1) + 1 + c * 2));
    expect(hi).toBe(65535);
  });
});

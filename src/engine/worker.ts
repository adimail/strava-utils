import { asset } from "@/app/asset";
import { loadDem, sampleDem } from "./dem";
import { toHeightmap } from "./export/data";
import { solidify, to3mf, toGlb, toObj, toPly, toStl, toStlParts } from "./export/solids";
import { contourSvg, profileSvg, routeSvg } from "./export/vector";
import { loadFeatures } from "./features";
import { fitRegion } from "./geo";
import {
  buildBuildings, buildGreenery, buildLabels, buildPins, buildPlate, buildRoads, buildRoute, buildSurface, buildTerrain,
  buildWater, computeNormals, type Surface, trackToModel,
} from "./model";
import { parseActivity } from "./parse";
import type { Args, EngineApi, Method, Request, Result, Response } from "./protocol";
import { canvasRaster } from "./raster";
import { computeSeries, computeStats } from "./stats";
import type { Font } from "./text";
import { fetchTerrain, fetchVector } from "./tiles";
import type { Dem, LayerGeometry, MapFeatures, Track } from "./types";

type Progress = (fraction: number) => void;
type Handlers = { [M in Method]: (args: Args<M>, progress: Progress) => Promise<Result<M>> | Result<M> };

let track: Track | null = null;
let surface: Surface | null = null;
let series: ReturnType<typeof computeSeries> | null = null;
// Keyed by region so that changing only size or detail never refetches.
let dem: { key: string; data: Promise<Dem> } | null = null;
let features: { key: string; data: Promise<MapFeatures> } | null = null;
let font: Promise<Font> | null = null;

const needTrack = () => track ?? fail("No route is open.");
const needSurface = () => surface ?? fail("The terrain is not ready yet.");
function fail(m: string): never {
  throw new Error(m);
}

const loadFont = () =>
  (font ??= fetch(asset("fonts/Inter_Bold.json"))
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error("The text font could not be loaded."))))
    .catch((e) => {
      font = null;
      throw e;
    }));

const EMPTY: LayerGeometry = { position: new Float32Array(), offset: new Float32Array(), index: new Uint32Array() };

const handlers: Handlers = {
  parse({ bytes, name }) {
    const a = parseActivity(bytes, name);
    const s = computeSeries(a.track);
    return { ...a, series: s, stats: computeStats(a.track, s) };
  },

  open(t) {
    track = t;
    surface = series = dem = features = null;
  },

  async terrain(spec, progress) {
    const t = needTrack();
    const region = fitRegion(t.lat, t.lon, spec.shape, spec.margin);
    const key = JSON.stringify(region);
    if (dem?.key !== key) {
      const entry = { key, data: loadDem(region, fetchTerrain, progress) };
      dem = entry;
      entry.data.catch(() => {
        if (dem === entry) dem = null;
      });
    }
    const raw = await dem!.data;
    const local = trackToModel(t, region, 1);
    let lowest = Infinity;
    for (let i = 0; i < local.length; i += 2) lowest = Math.min(lowest, sampleDem(raw, local[i], -local[i + 1]));
    const s = buildSurface(region, raw, { ...spec, lowestRoutePoint: lowest });
    if (track === t) {
      surface = s;
      series = computeSeries(t, (i) => sampleDem(raw, local[i * 2], -local[i * 2 + 1]));
    }
    const layer = buildTerrain(s);
    const topCount = s.grid.tris.length;
    const route = local.map((v) => v * s.scale);
    const ser = series ?? computeSeries(t);
    return {
      region, size: s.size, scale: s.scale, widthMm: s.widthMm, heightMm: s.heightMm, floor: s.floor, maxGround: s.maxGround,
      layer, normal: computeNormals(layer.position, layer.index, topCount), topCount,
      dem: s.dem, route, series: ser, stats: computeStats(t, ser),
    };
  },

  route({ width, pins }) {
    const s = needSurface(), t = needTrack();
    return { ...buildRoute(s, t, width), pins: pins ? buildPins(s, t, width) : EMPTY };
  },

  async features(_, progress) {
    const key = JSON.stringify(needSurface().region);
    if (features?.key !== key) {
      const entry = { key, data: loadFeatures(needSurface().region, fetchVector, progress) };
      features = entry;
      entry.data.catch(() => {
        if (features === entry) features = null;
      });
    }
    const f = await features!.data;
    const s = needSurface();
    const water = buildWater(s, f, canvasRaster);
    return {
      layers: {
        water: water.layer,
        greenery: buildGreenery(s, f, canvasRaster, water.coverage),
        roads: buildRoads(s, f),
        buildings: buildBuildings(s, f),
      },
      peaks: f.peaks
        .map((p) => ({ u: (p.x * s.scale) / s.size, v: (-p.y * s.scale) / s.size, name: p.name, ele: p.ele }))
        .filter((p) => Math.hypot(p.u, p.v) < 0.45)
        .sort((a, b) => (b.ele ?? 0) - (a.ele ?? 0))
        .slice(0, 8),
    };
  },

  async text(spec) {
    const s = needSurface();
    const plate = spec.plate && (spec.title || spec.subtitle);
    if (!plate && !spec.labels.length) return { plate: EMPTY, plateText: EMPTY, labels: EMPTY };
    const f = await loadFont();
    const p = plate ? buildPlate(s, f, spec.title, spec.subtitle) : { plate: EMPTY, text: EMPTY };
    return { plate: p.plate, plateText: p.text, labels: buildLabels(s, f, spec.labels) };
  },

  solids({ format, title, base, parts }) {
    const solids = solidify(parts);
    switch (format) {
      case "stl": return toStl(solids);
      case "stl-parts": return toStlParts(solids);
      case "3mf": return to3mf(solids, title);
      case "obj": return toObj(solids, base);
      case "ply": return toPly(solids);
      case "glb": return toGlb(solids, title);
    }
  },

  vector({ format, color }) {
    const s = needSurface(), t = needTrack();
    const utf8 = (v: string) => new TextEncoder().encode(v);
    switch (format) {
      case "contours": return utf8(contourSvg(s, t, { route: color }));
      case "route": return utf8(routeSvg(s, t, color));
      case "profile": return utf8(profileSvg(series ?? computeSeries(t), color));
      case "heightmap": return toHeightmap(s.dem);
    }
  },
};

/** Move large buffers instead of copying, except ones the worker still needs. */
function transferables(v: unknown, keep: Set<ArrayBufferLike>, out = new Set<ArrayBuffer>()): Set<ArrayBuffer> {
  if (ArrayBuffer.isView(v)) {
    if (!keep.has(v.buffer) && v.byteLength === v.buffer.byteLength) out.add(v.buffer as ArrayBuffer);
  } else if (v && typeof v === "object") for (const k of Object.values(v)) transferables(k, keep, out);
  return out;
}

self.onmessage = async ({ data }: MessageEvent<Request>) => {
  const post = (r: Response, transfer: Transferable[] = []) => (self as unknown as Worker).postMessage(r, transfer);
  try {
    const run = handlers[data.method] as (a: unknown, p: Progress) => unknown;
    const result = await run(data.args, (progress) => post({ id: data.id, progress }));
    const keep = new Set<ArrayBufferLike>([
      ...(surface ? [surface.dem.data.buffer, surface.ground.buffer, surface.grid.xz.buffer, surface.grid.tris.buffer] : []),
      ...(series ? [series.dist.buffer, series.ele.buffer, series.grade.buffer, ...(series.speed ? [series.speed.buffer] : [])] : []),
    ]);
    post({ id: data.id, ok: true, result }, [...transferables(result, keep)]);
  } catch (e) {
    post({ id: data.id, ok: false, error: e instanceof Error ? e.message : String(e) });
  }
};

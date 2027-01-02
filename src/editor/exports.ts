import { zipSync } from "fflate";
import { slug, type Units } from "@/app/format";
import { engine } from "@/engine/client";
import { toCsv, toGeoJson, toGpx, toKml } from "@/engine/export/data";
import type { Part } from "@/engine/export/solids";
import type { SolidFormat, VectorFormat } from "@/engine/protocol";
import { RAISE } from "@/engine/settings";
import { routeColors, terrainColors, themeById } from "@/engine/themes";
import { FEATURE_KEYS } from "@/engine/types";
import type { ImageSpec, VideoSpec } from "./media";
import { useEditor } from "./store";

export interface Job {
  units: Units;
  signal: AbortSignal;
  progress: (f: number) => void;
}
export interface ExportItem {
  id: string;
  name: string;
  ext: string;
  /** What someone would use it for. */
  use: string;
  run: (job: Job) => Promise<{ blob: Blob; filename: string }>;
}
export interface ExportGroup {
  name: string;
  items: ExportItem[];
}

/** Every visible part, exactly as shown in the preview. */
export function collectParts(): Part[] {
  const { terrain, route, features, text, settings: s, track } = useEditor.getState();
  if (!terrain || !route || !track) throw new Error("The model is still loading. Try again in a moment.");
  const theme = themeById(s.theme), routeColor = s.routeColor ?? theme.route;
  const at = (raise: number) => ({ base: s.base, verticalScale: s.verticalScale, raise });
  const colors = terrainColors(theme, terrain.layer.position, terrain.normal, terrain.maxGround);
  const parts: Part[] = [{ name: "terrain", color: theme.ramp[Math.floor(theme.ramp.length / 2)], layer: terrain.layer, bake: at(1), colors }];
  for (const k of FEATURE_KEYS)
    if (s.layers[k] && features)
      parts.push({ name: k, color: theme.layers[k], layer: features.layers[k], bake: at(k === "buildings" ? s.buildingScale : RAISE[k]) });
  parts.push({
    name: "route", color: routeColor, layer: route.layer, bake: at(s.routeHeight),
    colors: routeColors(s.routeColorMode, routeColor, terrain.series, track.hr, route.src, null),
  });
  parts.push({ name: "pins", color: routeColor, layer: route.pins, bake: at(s.routeHeight + 0.8) });
  if (text) {
    parts.push({ name: "plate", color: theme.plate, layer: text.plate, bake: at(1) });
    parts.push({ name: "title", color: theme.text, layer: text.plateText, bake: at(0.9) });
    parts.push({ name: "labels", color: theme.text, layer: text.labels, bake: at(1.4) });
  }
  return parts.filter((p) => p.layer.index.length);
}

const title = () => useEditor.getState().project?.name ?? "Route";
const blobOf = (data: Uint8Array | string, type: string) => new Blob([data as BlobPart], { type });

const solid = (format: SolidFormat, name: string, ext: string, suffix: string, type: string, use: string): ExportItem => ({
  id: format, name, ext, use,
  run: async () => {
    const base = slug(title());
    const data = await engine("solids", { format, title: title(), base, parts: collectParts() });
    return { blob: blobOf(data, type), filename: `${base}${suffix}` };
  },
});

const data = (id: string, name: string, ext: string, type: string, use: string, make: () => string): ExportItem => ({
  id, name, ext, use, run: async () => ({ blob: blobOf(make(), type), filename: `${slug(title())}.${ext.toLowerCase()}` }),
});

const routeColor = () => {
  const { settings: s } = useEditor.getState();
  return s.routeColor ?? themeById(s.theme).route;
};

const vector = (format: VectorFormat, name: string, ext: string, suffix: string, type: string, use: string): ExportItem => ({
  id: format, name, ext, use,
  run: async () => ({
    blob: blobOf(await engine("vector", { format, color: routeColor() }), type),
    filename: `${slug(title())}-${suffix}`,
  }),
});

const image = (id: string, name: string, use: string, spec: ImageSpec): ExportItem => ({
  id, name, ext: "PNG", use,
  run: async ({ units }) => ({ blob: await (await import("./media")).renderImage(spec, units), filename: `${slug(title())}-${id}.png` }),
});

const video = (id: string, name: string, use: string, spec: VideoSpec): ExportItem => ({
  id, name, ext: "MP4", use,
  run: async ({ units, progress, signal }) => {
    const v = await (await import("./media")).renderVideo(spec, units, progress, signal);
    return { blob: v.blob, filename: `${slug(title())}-${id}.${v.extension}` };
  },
});

const open = () => {
  const { track, terrain } = useEditor.getState();
  if (!track || !terrain) throw new Error("The model is still loading. Try again in a moment.");
  return { track, series: terrain.series, name: title() };
};

export const EXPORTS: ExportGroup[] = [
  {
    name: "3D print",
    items: [
      solid("3mf", "Colour print", "3MF", ".3mf", "model/3mf", "Bambu, Prusa and Orca. Keeps colours and size."),
      solid("stl", "Single colour", "STL", ".stl", "model/stl", "Works with every slicer."),
      solid("stl-parts", "Separate parts", "STL", "-parts.zip", "application/zip", "One STL per colour, aligned. Zipped."),
    ],
  },
  {
    name: "Images",
    items: [
      image("poster", "Poster", "4:5 with title and stats, 3200 × 4000", { width: 3200, height: 4000, caption: true, transparent: false }),
      image("story", "Story", "9:16 for phones, 1080 × 1920", { width: 1080, height: 1920, caption: true, transparent: false }),
      image("square", "Square post", "1:1, 2160 × 2160", { width: 2160, height: 2160, caption: true, transparent: false }),
      image("wallpaper", "4K wallpaper", "16:9 with no text, 3840 × 2160", { width: 3840, height: 2160, caption: false, transparent: false }),
      image("cutout", "Cut-out", "Transparent background, 3000 × 3000", { width: 3000, height: 3000, caption: false, transparent: true }),
    ],
  },
  {
    name: "Video",
    items: [
      video("flyover", "Route flyover", "Follows your route, 16:9, 16 seconds", { kind: "flyover", width: 1920, height: 1080, seconds: 16, caption: false }),
      video("flyover-story", "Flyover story", "Vertical with title and stats, 14 seconds", { kind: "flyover", width: 1080, height: 1920, seconds: 14, caption: true }),
      video("turntable", "Turntable", "Seamless loop, 1:1, 8 seconds", { kind: "turntable", width: 1080, height: 1080, seconds: 8, caption: false }),
    ],
  },
  {
    name: "3D software",
    items: [
      solid("glb", "Web and AR", "GLB", ".glb", "model/gltf-binary", "Blender, Unity, Unreal, three.js"),
      solid("obj", "Universal mesh", "OBJ", "-obj.zip", "application/zip", "Cinema 4D, Rhino, Maya. With materials."),
      solid("ply", "Coloured mesh", "PLY", ".ply", "application/octet-stream", "MeshLab, CloudCompare"),
      vector("heightmap", "Heightmap", "PNG", "heightmap.png", "image/png", "16-bit greyscale for game engines and CNC"),
    ],
  },
  {
    name: "Laser and vector",
    items: [
      vector("contours", "Contour map", "SVG", "contours.svg", "image/svg+xml", "Real-size layers for laser cutters and plotters"),
      vector("route", "Route line", "SVG", "line.svg", "image/svg+xml", "For stickers, engraving and tattoos"),
      vector("profile", "Elevation profile", "SVG", "profile.svg", "image/svg+xml", "Scalable climb chart"),
    ],
  },
  {
    name: "Route data",
    items: [
      data("gpx", "Cleaned route", "GPX", "application/gpx+xml", "Gaps in elevation filled from terrain", () => { const o = open(); return toGpx(o.name, o.track, o.series); }),
      data("geojson", "Map data", "GeoJSON", "application/geo+json", "Mapbox, QGIS, Leaflet", () => { const o = open(); return toGeoJson(o.name, o.track, o.series); }),
      data("kml", "Google Earth", "KML", "application/vnd.google-earth.kml+xml", "Opens in Google Earth and Maps", () => { const o = open(); return toKml(o.name, o.track, o.series, routeColor()); }),
      data("csv", "Spreadsheet", "CSV", "text/csv", "Every point with grade, speed and heart rate", () => { const o = open(); return toCsv(o.track, o.series); }),
    ],
  },
];

/** Everything except video, which takes a while to render, in one zip. */
export async function exportAll(job: Job): Promise<{ blob: Blob; filename: string }> {
  const groups = EXPORTS.filter((g) => g.name !== "Video");
  const total = groups.reduce((a, g) => a + g.items.length, 0);
  const files: Record<string, [Uint8Array, { level: 0 | 6 }]> = {};
  let done = 0;
  for (const g of groups)
    for (const item of g.items) {
      if (job.signal.aborted) throw new DOMException("Cancelled", "AbortError");
      const { blob, filename } = await item.run({ ...job, progress: () => {} });
      // Zips and images do not compress further.
      files[`${slug(g.name)}/${filename}`] = [new Uint8Array(await blob.arrayBuffer()), { level: /\.(stl|ply|glb|svg|csv|gpx|kml|geojson)$/.test(filename) ? 6 : 0 }];
      job.progress(++done / total);
    }
  return { blob: blobOf(zipSync(files), "application/zip"), filename: `${slug(title())}-everything.zip` };
}

/** A finished export, ready to preview, save again or hand to another app. */
export interface Result {
  id: string;
  blob: Blob;
  filename: string;
  url: string;
}

const asFile = ({ blob, filename }: { blob: Blob; filename: string }) => new File([blob], filename, { type: blob.type });

/** Phones have a share sheet that reaches Photos, Messages and the social apps; laptops want the file. */
export const canShare = (r: { blob: Blob; filename: string }) =>
  matchMedia("(pointer: coarse)").matches && !!navigator.canShare?.({ files: [asFile(r)] });

export const share = (r: { blob: Blob; filename: string }) => navigator.share({ files: [asFile(r)] });

export function download({ blob, filename }: { blob: Blob; filename: string }) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

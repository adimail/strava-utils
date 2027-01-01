import toast from "react-hot-toast";
import { engine } from "@/engine/client";
import type { ModelSettings } from "@/engine/settings";
import { asset } from "./asset";
import type { Track } from "@/engine/types";
import { getProject, patchProject, type ProjectMeta, saveProject, trackId } from "./projects";

/** Import one or more files. Returns the ids that succeeded. */
export async function importFiles(files: Iterable<File>): Promise<string[]> {
  const ids: string[] = [];
  for (const file of files) {
    try {
      ids.push(await importBytes(new Uint8Array(await file.arrayBuffer()), file.name));
    } catch (e) {
      toast.error(`${file.name}: ${(e as Error).message}`, { duration: 6000 });
    }
  }
  return ids;
}

export async function importBytes(bytes: Uint8Array, name: string, settings?: Partial<ModelSettings>): Promise<string> {
  const a = await engine("parse", { bytes, name });
  const id = await trackId(a.track);
  const now = Date.now();
  if (await getProject(id)) {
    await patchProject(id, { openedAt: now });
    return id;
  }
  const meta: ProjectMeta = {
    id, name: a.name, sport: a.sport, createdAt: now, openedAt: now, stats: a.stats, outline: outline(a.track), settings,
  };
  await saveProject(meta, a.track);
  return id;
}

export const SAMPLES = [
  { file: "mount-fuji", name: "Mount Fuji", detail: "Yoshida Trail, Japan", settings: { theme: "glacier", shape: "circle", margin: 0.5 } },
  { file: "grand-canyon", name: "Grand Canyon", detail: "Rim to Rim, Arizona", settings: { theme: "canyon" } },
  { file: "katraj-sinhagad", name: "Katraj to Sinhagad", detail: "Sahyadris, India", settings: { theme: "alpine", shape: "hexagon" } },
] satisfies { file: string; name: string; detail: string; settings: Partial<ModelSettings> }[];

export async function importSample(file: string): Promise<string> {
  const res = await fetch(asset(`samples/${file}.gpx`));
  if (!res.ok) throw new Error("The sample could not be loaded.");
  return importBytes(new Uint8Array(await res.arrayBuffer()), `${file}.gpx`, SAMPLES.find((s) => s.file === file)?.settings);
}

function outline(t: Track): string {
  const k = Math.cos((t.lat[0] * Math.PI) / 180), n = t.lat.length;
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (let i = 0; i < n; i++) {
    const x = t.lon[i] * k, y = -t.lat[i];
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    y0 = Math.min(y0, y);
    y1 = Math.max(y1, y);
  }
  const s = 84 / Math.max(x1 - x0, y1 - y0, 1e-9);
  const ox = 50 - ((x1 - x0) * s) / 2, oy = 50 - ((y1 - y0) * s) / 2;
  const starts = new Set(t.segments), step = Math.max(1, Math.floor(n / 240));
  let d = "";
  for (let i = 0; i < n; i++) {
    const first = starts.has(i);
    if (!first && i % step && i !== n - 1) continue;
    d += `${first ? "M" : "L"}${((t.lon[i] * k - x0) * s + ox).toFixed(1)} ${((-t.lat[i] - y0) * s + oy).toFixed(1)}`;
  }
  return d;
}

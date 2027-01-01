import { createStore, del, entries, get, set, update } from "idb-keyval";
import type { ModelSettings } from "@/engine/settings";
import type { Stats, Track } from "@/engine/types";

/** Everything is stored in this browser. Nothing is ever uploaded. */
export interface ProjectMeta {
  id: string;
  name: string;
  sport: string | null;
  createdAt: number;
  openedAt: number;
  stats: Stats;
  /** Route outline as an SVG path in a 100x100 box. */
  outline: string;
  thumbnail?: string;
  settings?: Partial<ModelSettings>;
}

const metaStore = createStore("topographer-projects", "meta");
const trackStore = createStore("topographer-tracks", "tracks");

/**
 * IndexedDB writes die with the page, so a change made just before closing the
 * tab would be lost. Patches go to localStorage first, which is synchronous,
 * and are replayed on the next visit if the real write never finished.
 */
const JOURNAL = "topographer-unsaved";
type Journal = Record<string, Partial<ProjectMeta>>;

function journal(change: (j: Journal) => void) {
  try {
    const j: Journal = JSON.parse(localStorage.getItem(JOURNAL) ?? "{}");
    change(j);
    if (Object.keys(j).length) localStorage.setItem(JOURNAL, JSON.stringify(j));
    else localStorage.removeItem(JOURNAL);
  } catch {
    // Storage is blocked or full. The IndexedDB write still goes ahead.
  }
}

const apply = async (id: string, patch: Partial<ProjectMeta>) => {
  if (!(await get(id, metaStore))) return;
  await update<ProjectMeta>(id, (m) => ({ ...m!, ...patch }), metaStore);
};

const replayed = (async () => {
  let left: Journal = {};
  journal((j) => {
    left = { ...j };
  });
  for (const [id, patch] of Object.entries(left)) await apply(id, patch);
  journal((j) => {
    for (const id in left) if (JSON.stringify(j[id]) === JSON.stringify(left[id])) delete j[id];
  });
})().catch((e) => console.error(e));

export async function listProjects(): Promise<ProjectMeta[]> {
  await replayed;
  const all = await entries<string, ProjectMeta>(metaStore);
  return all.map(([, v]) => v).sort((a, b) => b.openedAt - a.openedAt);
}

export async function saveProject(meta: ProjectMeta, track: Track) {
  await set(meta.id, track, trackStore);
  await set(meta.id, meta, metaStore);
}

export async function loadProject(id: string): Promise<{ meta: ProjectMeta; track: Track } | null> {
  await replayed;
  const [meta, track] = await Promise.all([get<ProjectMeta>(id, metaStore), get<Track>(id, trackStore)]);
  return meta && track ? { meta, track } : null;
}

export const getProject = (id: string) => get<ProjectMeta>(id, metaStore);

/** A no-op if the project was deleted meanwhile, so late autosaves cannot revive it. */
export async function patchProject(id: string, patch: Partial<ProjectMeta>) {
  // Pictures are large and can be redrawn, so they skip the journal.
  const keep = !patch.thumbnail;
  if (keep) journal((j) => {
    j[id] = { ...j[id], ...patch };
  });
  await apply(id, patch);
  if (keep) journal((j) => {
    // Drop only what this call wrote; a newer value is still on its way.
    for (const k of Object.keys(patch) as (keyof ProjectMeta)[])
      if (j[id] && JSON.stringify(j[id][k]) === JSON.stringify(patch[k])) delete j[id][k];
    if (j[id] && !Object.keys(j[id]).length) delete j[id];
  });
}

export async function removeProject(id: string) {
  await Promise.all([del(id, metaStore), del(id, trackStore)]);
}

/** Same file, same id: re-importing opens the existing project. */
export async function trackId(track: Track): Promise<string> {
  const n = track.lat.length, bytes = new Float64Array(n * 2);
  bytes.set(track.lat);
  bytes.set(track.lon, n);
  const text = new TextEncoder().encode(String(track.time[0]));
  const all = new Uint8Array(bytes.byteLength + text.length);
  all.set(new Uint8Array(bytes.buffer));
  all.set(text, bytes.byteLength);
  // crypto.subtle only exists on https and localhost; LAN use needs a fallback.
  if (globalThis.crypto?.subtle) {
    const h = new Uint8Array(await crypto.subtle.digest("SHA-256", all));
    return [...h.slice(0, 8)].map((b) => b.toString(16).padStart(2, "0")).join("");
  }
  let a = 0x811c9dc5, b = 0x1000193;
  for (const v of all) {
    a = Math.imul(a ^ v, 0x01000193);
    b = Math.imul(b ^ v, 0x85ebca6b);
  }
  return [(a >>> 0), (b >>> 0)].map((v) => v.toString(16).padStart(8, "0")).join("");
}

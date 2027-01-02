import { create } from "zustand";
import { patchProject, type ProjectMeta } from "@/app/projects";
import type { FeaturesResult, RouteResult, TerrainResult, TextResult } from "@/engine/protocol";
import { DEFAULT_SETTINGS, type ModelSettings } from "@/engine/settings";
import type { Track } from "@/engine/types";

export type Tab = "shape" | "style" | "text" | "export";
export type Sheet = "closed" | "half" | "full";
export type Load = { state: "idle" | "busy" | "ready" } | { state: "error"; message: string };

export interface EditorState {
  project: ProjectMeta | null;
  track: Track | null;
  settings: ModelSettings;
  past: ModelSettings[];
  future: ModelSettings[];

  terrain: TerrainResult | null;
  route: RouteResult | null;
  features: FeaturesResult | null;
  text: TextResult | null;
  terrainLoad: Load;
  featuresLoad: Load;
  progress: number;

  tab: Tab;
  /** How far the settings are pulled up on a small screen. Ignored on a wide one. */
  sheet: Sheet;
  /** Pixels of the stage hidden behind that sheet. */
  cover: number;
  /** Text waiting for a click on the terrain. */
  placing: string | null;
  activeLabel: string | null;
  playing: boolean;
  /** Distance fraction along the route under the cursor or playhead. */
  cursor: number | null;
  help: boolean;

  set: (patch: Partial<EditorState>) => void;
  /** Change settings. Rapid edits to the same keys collapse into one undo step. */
  update: (patch: Partial<ModelSettings>) => void;
  /** Change settings without touching history, e.g. automatic defaults. */
  init: (patch: Partial<ModelSettings>) => void;
  undo: () => void;
  redo: () => void;
  rename: (name: string) => void;
  open: (meta: ProjectMeta, track: Track) => void;
  close: () => void;
}

let lastEdit = { keys: "", at: 0 };
let saveTimer: ReturnType<typeof setTimeout> | undefined;
let unsaved: (() => void) | null = null;

function autosave(id: string | undefined, settings: ModelSettings) {
  if (!id) return;
  clearTimeout(saveTimer);
  unsaved = () => {
    unsaved = null;
    clearTimeout(saveTimer);
    void patchProject(id, { settings });
  };
  saveTimer = setTimeout(unsaved, 400);
}
/** Write pending edits now; called when leaving the editor or the page. */
export const flush = () => unsaved?.();

const CLEAN = {
  terrain: null, route: null, features: null, text: null,
  terrainLoad: { state: "idle" } as Load, featuresLoad: { state: "idle" } as Load,
  progress: 0, placing: null, activeLabel: null, playing: false, cursor: null, help: false,
  past: [], future: [], sheet: "closed" as Sheet, cover: 0,
};

export const useEditor = create<EditorState>((set, get) => ({
  project: null,
  track: null,
  settings: DEFAULT_SETTINGS,
  tab: "style",
  ...CLEAN,

  set,
  update: (patch) => {
    const { settings, past, project } = get();
    const keys = Object.keys(patch).join();
    const now = Date.now();
    const merge = past.length > 0 && keys === lastEdit.keys && now - lastEdit.at < 700;
    lastEdit = { keys, at: now };
    const next = { ...settings, ...patch };
    set({ settings: next, past: merge ? past : [...past.slice(-79), settings], future: [] });
    autosave(project?.id, next);
  },
  init: (patch) => {
    const next = { ...get().settings, ...patch };
    set({ settings: next });
    autosave(get().project?.id, next);
  },
  undo: () => {
    const { past, future, settings, project } = get();
    const prev = past[past.length - 1];
    if (!prev) return;
    lastEdit.at = 0;
    set({ settings: prev, past: past.slice(0, -1), future: [settings, ...future] });
    autosave(project?.id, prev);
  },
  redo: () => {
    const { past, future, settings, project } = get();
    const next = future[0];
    if (!next) return;
    lastEdit.at = 0;
    set({ settings: next, past: [...past, settings], future: future.slice(1) });
    autosave(project?.id, next);
  },
  rename: (name) => {
    const { project } = get();
    if (!project || !name.trim()) return;
    set({ project: { ...project, name: name.trim() } });
    void patchProject(project.id, { name: name.trim() });
  },
  open: (meta, track) => {
    flush();
    set({
      ...CLEAN, project: meta, track, tab: "style",
      // Merge, so projects saved by an older version pick up new options.
      settings: { ...DEFAULT_SETTINGS, ...meta.settings, layers: { ...DEFAULT_SETTINGS.layers, ...meta.settings?.layers } },
    });
  },
  close: () => {
    flush();
    set({ ...CLEAN, project: null, track: null });
  },
}));

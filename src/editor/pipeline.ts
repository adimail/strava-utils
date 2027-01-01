import { summary } from "@/app/format";
import { patchProject } from "@/app/projects";
import { usePrefs } from "@/app/prefs";
import { engine } from "@/engine/client";
import { autoVerticalScale } from "@/engine/settings";
import { type EditorState, useEditor } from "./store";

/**
 * Runs `fn` with at most one call in flight. Calls made meanwhile collapse
 * into a single rerun, so dragging a slider never queues stale work.
 */
function latest(fn: () => Promise<void>) {
  let running = false, again = false;
  return async () => {
    if (running) {
      again = true;
      return;
    }
    running = true;
    try {
      do {
        again = false;
        await fn();
      } while (again);
    } finally {
      running = false;
    }
  };
}

const terrainSpec = ({ settings: s }: EditorState) => ({
  shape: s.shape, margin: s.margin, size: s.size, resolution: s.resolution, smoothing: s.smoothing,
});
const routeSpec = ({ settings: s }: EditorState) => ({ width: s.routeWidth, pins: s.pins });
const textSpec = ({ settings: s, project, terrain }: EditorState) => ({
  plate: s.plate,
  title: s.plateTitle || project?.name || "",
  subtitle: s.plateSubtitle || (terrain ? summary(terrain.stats, usePrefs.getState().units) : ""),
  labels: s.labels,
});

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Ignore results that arrive after another project was opened. */
const guard = () => {
  const id = useEditor.getState().project?.id;
  return () => id !== undefined && useEditor.getState().project?.id === id;
};

const runRoute = latest(async () => {
  const s = useEditor.getState();
  if (!s.terrain) return;
  const current = guard();
  const route = await engine("route", routeSpec(s));
  if (current()) s.set({ route });
});

const runText = latest(async () => {
  const s = useEditor.getState();
  if (!s.terrain) return;
  const current = guard();
  const text = await engine("text", textSpec(s));
  if (current()) s.set({ text });
});

const runFeatures = latest(async () => {
  const s = useEditor.getState();
  if (!s.terrain) return;
  const current = guard();
  s.set({ featuresLoad: { state: "busy" } });
  try {
    const features = await engine("features", {});
    if (current()) s.set({ features, featuresLoad: { state: "ready" } });
  } catch (e) {
    if (current()) s.set({ features: null, featuresLoad: { state: "error", message: message(e) } });
  }
});

const runTerrain = latest(async () => {
  const s = useEditor.getState();
  if (!s.track) return;
  const current = guard();
  const fresh = s.project?.settings?.verticalScale === undefined && !s.terrain;
  s.set({ terrainLoad: { state: "busy" }, progress: 0 });
  try {
    const terrain = await engine("terrain", terrainSpec(s), (progress) => current() && s.set({ progress }));
    if (!current()) return;
    if (fresh) s.init({ verticalScale: autoVerticalScale(terrain.maxGround, terrain.size) });
    s.set({ terrain, terrainLoad: { state: "ready" }, progress: 1 });
    if (fresh && s.project) void patchProject(s.project.id, { stats: terrain.stats });
    // The route first: it is instant, while map data may need the network.
    await Promise.all([runRoute(), runText()]).catch((e) => console.error(e));
    void runFeatures();
  } catch (e) {
    if (current()) s.set({ terrainLoad: { state: "error", message: message(e) } });
  }
});

export const retryTerrain = runTerrain;
export const retryFeatures = runFeatures;

/** Connects settings to the worker. Returns a disposer. */
export function startPipeline(): () => void {
  const key = (v: unknown) => JSON.stringify(v);
  const { track } = useEditor.getState();
  if (!track) return () => {};
  void engine("open", track).then(runTerrain);
  const stopPrefs = usePrefs.subscribe(() => void runText().catch(console.error));
  const stop = useEditor.subscribe((s, p) => {
    if (s.project?.id !== p.project?.id || !s.terrain) return;
    if (s.settings !== p.settings && key(terrainSpec(s)) !== key(terrainSpec(p))) void runTerrain();
    else if (s.settings !== p.settings && key(routeSpec(s)) !== key(routeSpec(p))) void runRoute().catch(console.error);
    if ((s.settings !== p.settings || s.project !== p.project) && key(textSpec(s)) !== key(textSpec({ ...p, terrain: s.terrain })))
      void runText().catch(console.error);
  });
  return () => {
    stop();
    stopPrefs();
  };
}

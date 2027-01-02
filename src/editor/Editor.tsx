import { Link } from "@tanstack/react-router";
import { ArrowLeft, Box, Download, Keyboard, Maximize, Redo2, RotateCw, Square, Undo2 } from "lucide-react";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { loadProject, patchProject } from "@/app/projects";
import { usePrefs } from "@/app/prefs";
import { themeById } from "@/engine/themes";
import { Button, IconButton } from "@/ui/controls";
import { ringStep } from "./ground";
import { Panel } from "./panels";
import { retryTerrain, startPipeline } from "./pipeline";
import { Profile } from "./Profile";
import type { ViewName } from "./shots";
import { flush, useEditor } from "./store";

const loadViewer = () => import("./Viewer");
const Viewer = lazy(loadViewer);
const view = (n: ViewName) => void loadViewer().then((m) => m.stage.view(n));

export function Editor({ id }: { id: string }) {
  const [missing, setMissing] = useState(false);
  const ready = useEditor((s) => s.project?.id === id);

  useEffect(() => {
    let stop = () => {}, gone = false;
    setMissing(false);
    void loadProject(id).then((p) => {
      if (gone) return;
      if (!p) return setMissing(true);
      useEditor.getState().open(p.meta, p.track);
      void patchProject(id, { openedAt: Date.now() });
      stop = startPipeline();
    }).catch(() => setMissing(true));
    return () => {
      gone = true;
      stop();
      useEditor.getState().close();
    };
  }, [id]);

  useEffect(() => {
    const save = () => flush();
    addEventListener("pagehide", save);
    // Phones often kill a background tab without a pagehide.
    document.addEventListener("visibilitychange", save);
    return () => {
      removeEventListener("pagehide", save);
      document.removeEventListener("visibilitychange", save);
    };
  }, []);
  useThumbnail();
  useShortcuts();

  if (missing)
    return (
      <main className="grid min-h-dvh place-items-center p-6 text-center">
        <div>
          <h1 className="text-xl font-semibold">This route is not in this browser</h1>
          <p className="mt-2 mb-6 max-w-[44ch] text-soft">Routes are stored on the device that imported them. Import the file again to open it here.</p>
          <Link to="/" className="inline-flex h-10 items-center rounded-full bg-ink px-5 font-medium text-black hover:bg-white">Go to your routes</Link>
        </div>
      </main>
    );

  return (
    <div className="flex h-dvh flex-col overflow-hidden wide:flex-row">
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <TopBar />
        {ready ? <Stage /> : <div className="flex-1" />}
        <Profile />
      </div>
      {ready ? <Panel /> : <div className="bg-panel narrow:h-15 wide:w-[360px] wide:border-l wide:border-line wide:short:w-[320px]" />}
    </div>
  );
}

function TopBar() {
  const project = useEditor((s) => s.project), rename = useEditor((s) => s.rename);
  const canUndo = useEditor((s) => s.past.length > 0), canRedo = useEditor((s) => s.future.length > 0);
  const { undo, redo, set } = useEditor.getState();
  const units = usePrefs((s) => s.units), setUnits = usePrefs((s) => s.setUnits);
  const [name, setName] = useState("");
  useEffect(() => setName(project?.name ?? ""), [project?.name]);
  return (
    <header className="relative z-10 flex h-14 shrink-0 items-center gap-1 border-b border-line bg-panel px-2 pl-[max(0.5rem,env(safe-area-inset-left))] short:h-12">
      <Link to="/" aria-label="Your routes" title="Your routes" className="inline-flex size-9 shrink-0 items-center justify-center rounded-full text-soft transition-colors hover:bg-raised hover:text-ink"><ArrowLeft size={18} /></Link>
      <h1 className="min-w-0 flex-1">
        <input
          aria-label="Route name" value={name} maxLength={80} spellCheck={false}
          className="h-9 w-full max-w-[420px] truncate border-b border-transparent bg-transparent px-1 text-[16px] font-medium outline-none transition-colors hover:border-faint focus:border-brand"
          onChange={(e) => setName(e.target.value)}
          onBlur={() => (name.trim() ? name.trim() !== project?.name && rename(name) : setName(project?.name ?? ""))}
          onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        />
      </h1>
      <IconButton label="Undo (Ctrl or ⌘ Z)" disabled={!canUndo} onClick={undo}><Undo2 size={17} /></IconButton>
      <IconButton label="Redo (Shift Ctrl or ⌘ Z)" disabled={!canRedo} onClick={redo}><Redo2 size={17} /></IconButton>
      <Button variant="ghost" className="w-11 px-0" aria-label={`Units: ${units}. Switch`} title="Switch units" onClick={() => setUnits(units === "metric" ? "imperial" : "metric")}>{units === "metric" ? "km" : "mi"}</Button>
      <Button variant="primary" className="ml-1 narrow:hidden" onClick={() => set({ tab: "export", sheet: "half" })}><Download size={15} /> Export</Button>
    </header>
  );
}

function Stage() {
  const theme = themeById(useEditor((s) => s.settings.theme));
  const load = useEditor((s) => s.terrainLoad), progress = useEditor((s) => s.progress), has = useEditor((s) => !!s.terrain);
  const outline = useEditor((s) => s.project?.outline), placing = useEditor((s) => s.placing);
  const rings = useEditor((s) => s.settings.rings), terrain = useEditor((s) => s.terrain);
  const units = usePrefs((s) => s.units);
  const cover = useEditor((s) => s.cover), sheet = useEditor((s) => s.sheet), playing = useEditor((s) => s.playing);
  const help = useEditor((s) => s.help);
  const setHelp = (v: boolean) => useEditor.getState().set({ help: v });
  const chip = theme.light ? "text-neutral-700 hover:bg-black/10 hover:text-black" : "text-white/75 hover:bg-white/15 hover:text-white";
  const glass = theme.light ? "border-black/15 bg-white/60" : "border-white/15 bg-black/55";
  return (
    <div id="stage" className="stage relative min-h-0 flex-1 overflow-hidden" style={{ "--stage-near": theme.background[0], "--stage-far": theme.background[1] } as React.CSSProperties}>
      <div className="absolute inset-0"><Suspense><Viewer /></Suspense></div>

      {/* Everything drawn over the model keeps to the part a phone sheet leaves visible. */}
      <div className="pointer-events-none absolute inset-x-0 top-0 *:pointer-events-auto" style={{ bottom: cover }}>
      {!has && load.state !== "error" && (
        <div role="status" className="pointer-events-none! absolute inset-0 grid place-items-center">
          <div className="w-56 text-center">
            <svg viewBox="0 0 100 100" className="mx-auto size-40" fill="none" aria-hidden="true">
              {outline && <path d={outline} pathLength={1} className="draw" stroke={theme.route} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />}
            </svg>
            <div className="mx-auto mt-5 h-1 w-40 overflow-hidden rounded-full bg-black/25"><div className="h-full origin-left rounded-full transition-transform duration-300" style={{ background: theme.route, transform: `scaleX(${Math.max(0.05, progress)})` }} /></div>
            <p className={`mt-3 text-[13px] ${theme.light ? "text-black/70" : "text-white/75"}`}>Fetching the landscape</p>
          </div>
        </div>
      )}
      {load.state === "error" && (
        <div role="alert" className="absolute inset-x-4 top-1/2 mx-auto max-w-sm -translate-y-1/2 rounded-2xl border border-line bg-panel p-6 text-center">
          <p className="mb-4 text-[14px]">{load.message}</p>
          <Button variant="primary" onClick={() => void retryTerrain()}><RotateCw size={14} /> Try again</Button>
        </div>
      )}
      {placing && (
        <p role="status" className="pointer-events-none! absolute top-4 left-1/2 max-w-[calc(100%-2rem)] -translate-x-1/2 truncate rounded-full bg-black/75 px-4 py-2 text-[13px] text-white narrow:top-16">
          <span className="pointer-coarse:hidden">Click to place “{placing}”, Esc to cancel</span>
          <span className="pointer-fine:hidden">Tap the model to place “{placing}”</span>
        </p>
      )}

      <div className={`absolute top-3 left-3 flex rounded-full border p-0.5 backdrop-blur-md ${glass}`}>
        {([["hero", "3D view (1)", Box], ["top", "Top view (2)", Square]] as const).map(([n, label, Icon]) => (
          <IconButton key={n} label={label} className={chip} onClick={() => view(n)}><Icon size={16} strokeWidth={1.75} /></IconButton>
        ))}
        <IconButton label="Full screen (F)" className={chip} onClick={fullscreen}><Maximize size={15} strokeWidth={1.75} /></IconButton>
        <IconButton label="Keyboard shortcuts (?)" className={`${chip} pointer-coarse:hidden narrow:hidden`} aria-expanded={help} onClick={() => setHelp(!help)}><Keyboard size={16} strokeWidth={1.75} /></IconButton>
      </div>
      {terrain && (
        <dl className={`pointer-events-none! absolute top-4 right-4 grid grid-cols-[auto_auto] gap-x-4 text-right text-[12px] tabular-nums max-sm:hidden ${theme.light ? "text-black/70" : "text-white/70"}`}>
          <dt>Scale</dt><dd>1:{Math.round(1000 / terrain.scale).toLocaleString("en-US")}</dd>
          {rings && <><dt>Rings</dt><dd>{ringStep(terrain, units).label}</dd></>}
        </dl>
      )}
      {terrain && !playing && !(cover && sheet === "full") && (
        <div className="pointer-events-none! absolute inset-x-0 bottom-8 text-center"><Hint light={theme.light} /></div>
      )}
      {help && (
        <dl className="absolute top-14 left-3 grid grid-cols-[auto_1fr] gap-x-5 gap-y-1.5 rounded-xl border border-line bg-panel p-4 text-[13px]">
          {SHORTCUTS.map(([k, v]) => [<dt key={k} className="font-medium">{k}</dt>, <dd key={v} className="text-soft">{v}</dd>])}
        </dl>
      )}
      <p className={`absolute right-2 bottom-1.5 text-[11px] ${theme.light ? "text-black/60" : "text-white/55"}`}>
        <a className="hover:underline" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap</a>{" "}
        <a className="hover:underline" href="https://openfreemap.org" target="_blank" rel="noreferrer">OpenFreeMap</a>{" "}
        <a className="hover:underline" href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md" target="_blank" rel="noreferrer">Terrain: Mapzen</a>
      </p>
      </div>
    </div>
  );
}

/** Shown once, until the first time someone moves the model. */
function Hint({ light }: { light: boolean }) {
  const [on, setOn] = useState(() => !localStorage.getItem("topographer-moved"));
  useEffect(() => {
    if (!on) return;
    const el = document.getElementById("stage");
    const done = (e: Event) => {
      if (!(e.target instanceof HTMLCanvasElement)) return;
      localStorage.setItem("topographer-moved", "1");
      setOn(false);
    };
    el?.addEventListener("pointerdown", done);
    el?.addEventListener("wheel", done, { passive: true });
    return () => {
      el?.removeEventListener("pointerdown", done);
      el?.removeEventListener("wheel", done);
    };
  }, [on]);
  return on ? <p className={`pointer-events-none text-[13px] ${light ? "text-black/70" : "text-white/75"}`}>Drag to turn it, <span className="pointer-coarse:hidden">scroll</span><span className="pointer-fine:hidden">pinch</span> to zoom</p> : null;
}

const SHORTCUTS = [
  ["Drag", "Orbit"], ["Right drag", "Pan"], ["Scroll", "Zoom"], ["Space", "Play flyover"], ["1 2 3 4", "3D, top, front, side"],
  ["E", "Export"], ["F", "Full screen"], ["Ctrl or ⌘ Z", "Undo"], ["Shift Ctrl or ⌘ Z", "Redo"],
];

function fullscreen() {
  if (document.fullscreenElement) void document.exitFullscreen();
  else void document.getElementById("stage")?.requestFullscreen?.().catch(() => {});
}

function useShortcuts() {
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const s = useEditor.getState();
      const el = e.target as HTMLElement;
      const typing = el.matches("input:not([type=range]):not([type=radio]):not([type=checkbox]), textarea, select");
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z" && !typing) {
        e.preventDefault();
        return e.shiftKey ? s.redo() : s.undo();
      }
      if (e.key === "Escape" && s.placing) return s.set({ placing: null });
      if (typing || e.metaKey || e.ctrlKey || e.altKey || !s.terrain) return;
      const views: Record<string, ViewName> = { "1": "hero", "2": "top", "3": "front", "4": "side" };
      if (views[e.key]) view(views[e.key]);
      // Space must still press a focused button.
      else if (e.key === " " && !el.closest("button, a, [role=tab], label")) {
        e.preventDefault();
        s.set({ playing: !s.playing });
      } else if (e.key === "?") s.set({ help: !s.help });
      else if (e.key === "e") s.set({ tab: "export", sheet: "half" });
      else if (e.key === "f") fullscreen();
    };
    addEventListener("keydown", on);
    return () => removeEventListener("keydown", on);
  }, []);
}

/** Refresh the library picture once the model has been still for a moment. */
function useThumbnail() {
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    const stop = useEditor.subscribe((s, p) => {
      if (s.settings === p.settings && s.features === p.features && s.text === p.text && s.route === p.route) return;
      clearTimeout(timer.current);
      if (!s.terrain || !s.route) return;
      timer.current = setTimeout(async () => {
        const { project, playing, placing } = useEditor.getState();
        if (!project || playing || placing || document.hidden) return;
        const thumbnail = await import("./media").then((m) => m.renderThumbnail()).catch(() => null);
        if (thumbnail && useEditor.getState().project?.id === project.id) void patchProject(project.id, { thumbnail });
      }, 1800);
    });
    return () => {
      clearTimeout(timer.current);
      stop();
    };
  }, []);
}

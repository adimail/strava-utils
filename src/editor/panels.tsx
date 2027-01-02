import { Box, Check, Clapperboard, Download, Hexagon, Image as ImageIcon, LoaderCircle, MapPin, Palette, Plus, RotateCw, Share, Trash2, Type, Wand2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { bytes, metres, summary } from "@/app/format";
import { usePrefs } from "@/app/prefs";
import { plateSize } from "@/engine/model";
import { autoVerticalScale, DEFAULT_SETTINGS as D, RESOLUTIONS, type RouteColorMode } from "@/engine/settings";
import { metricRamp, metricSeries, THEMES, themeById } from "@/engine/themes";
import { FEATURE_KEYS, type FeatureKey, type Shape } from "@/engine/types";
import { cn } from "@/ui/cn";
import { Button, IconButton, Section, Segmented, Slider, Switch, TextField } from "@/ui/controls";
import { ringStep } from "./ground";
import { canShare, download, EXPORTS, exportAll, type ExportItem, type Job, type Result, share } from "./exports";
import { retryFeatures } from "./pipeline";
import { Sheet } from "./Sheet";
import { type Tab, useEditor } from "./store";
import { useMedia, WIDE } from "@/ui/useMedia";
import { useShallow } from "zustand/react/shallow";

const TABS = [
  { id: "style", label: "Style", Icon: Palette },
  { id: "shape", label: "Shape", Icon: Hexagon },
  { id: "text", label: "Text", Icon: Type },
  { id: "export", label: "Export", Icon: Download },
] satisfies { id: Tab; label: string; Icon: unknown }[];

export function Panel() {
  const tab = useEditor((s) => s.tab), sheet = useEditor((s) => s.sheet), set = useEditor((s) => s.set);
  const wide = useMedia(WIDE), closed = !wide && sheet === "closed";
  return (
    <aside className="relative z-20 flex min-h-0 flex-col bg-panel narrow:shrink-0 wide:w-[360px] wide:border-l wide:border-line wide:short:w-[320px]" aria-label="Model settings">
      <div role="tablist" className="relative z-20 flex h-14 shrink-0 gap-1 bg-panel px-3 narrow:box-content narrow:border-t narrow:border-line narrow:pb-[env(safe-area-inset-bottom)] wide:border-b wide:border-line wide:pr-[max(0.75rem,env(safe-area-inset-right))] short:h-12">
        {TABS.map((t, i) => (
          <button
            key={t.id} id={`tab-${t.id}`} type="button" role="tab" aria-selected={tab === t.id && !closed} aria-controls="panel" tabIndex={tab === t.id ? 0 : -1}
            className={cn(
              "relative flex h-full flex-1 items-center justify-center text-[14px] text-faint transition-colors duration-150 hover:text-ink narrow:flex-col narrow:gap-1 narrow:text-[11px]",
              "wide:after:absolute wide:after:inset-x-2 wide:after:-bottom-px wide:after:h-px wide:after:bg-ink wide:after:opacity-0 wide:after:transition-opacity",
              tab === t.id && !closed && "text-ink wide:after:opacity-100",
            )}
            // On a phone, a second tap on the open tab puts the sheet away.
            onClick={() => set({ tab: t.id, sheet: tab === t.id && sheet !== "closed" ? "closed" : sheet === "closed" ? "half" : sheet })}
            onKeyDown={(e) => {
              const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
              if (!d) return;
              const next = TABS[(i + d + TABS.length) % TABS.length].id;
              set({ tab: next });
              document.getElementById(`tab-${next}`)?.focus();
            }}
          >
            <t.Icon size={20} strokeWidth={1.6} className="wide:hidden" aria-hidden="true" />
            {t.label}
          </button>
        ))}
      </div>
      <Sheet label={TABS.find((t) => t.id === tab)!.label}>
        {tab === "shape" && <ShapePanel />}
        {tab === "style" && <StylePanel />}
        {tab === "text" && <TextPanel />}
        {tab === "export" && <ExportPanel />}
      </Sheet>
    </aside>
  );
}

const SHAPES: { value: Shape; title: string; path: string }[] = [
  { value: "square", title: "Square", path: "M4 4h16v16H4z" },
  { value: "rectangle", title: "Fitted rectangle", path: "M2 6.5h20v11H2z" },
  { value: "circle", title: "Circle", path: "M12 3a9 9 0 1 1 0 18a9 9 0 0 1 0-18z" },
  { value: "hexagon", title: "Hexagon", path: "M7 3.34h10l5 8.66-5 8.66H7L2 12z" },
];

function ShapePanel() {
  const s = useEditor((x) => x.settings), update = useEditor((x) => x.update), terrain = useEditor((x) => x.terrain);
  const auto = terrain ? autoVerticalScale(terrain.maxGround, terrain.size) : D.verticalScale;
  const plate = terrain && s.plate ? plateSize(s.shape, terrain.widthMm, terrain.heightMm) : null;
  const depth = terrain ? (plate ? terrain.heightMm / 2 + plate.outer : terrain.heightMm) : 0;
  const height = terrain ? s.base + terrain.maxGround * s.verticalScale : 0;
  return (
    <>
      <Section title="Outline">
        <Segmented
          label="Outline" value={s.shape} onChange={(shape) => update({ shape })}
          options={SHAPES.map((o) => ({
            value: o.value, title: o.title,
            label: <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d={o.path} /></svg>,
          }))}
        />
        <Slider label="Space around route" value={s.margin} min={0.02} max={0.6} step={0.01} display={100} unit="%" reset={D.margin} onChange={(margin) => update({ margin })} />
      </Section>
      <Section
        title="Terrain"
        aside={
          <Button variant="ghost" className="h-7 px-2 text-[12px]" disabled={s.verticalScale === auto} onClick={() => update({ verticalScale: auto })}>
            <Wand2 size={13} /> Auto height
          </Button>
        }
      >
        <Slider label="Height" value={s.verticalScale} min={0.5} max={12} step={0.1} unit="×" reset={auto} onChange={(verticalScale) => update({ verticalScale })}
          hint={s.verticalScale === 1 ? "True to life" : undefined} />
        <Slider label="Smoothing" value={s.smoothing} min={0} max={1} step={0.05} display={100} unit="%" reset={D.smoothing} onChange={(smoothing) => update({ smoothing })} />
        <div>
          <p className="mb-1.5 text-[13px] text-soft">Detail</p>
          <Segmented label="Detail" value={s.resolution} options={RESOLUTIONS} onChange={(resolution) => update({ resolution })} />
        </div>
      </Section>
      <Section title="Route">
        <Slider label="Width" value={s.routeWidth} min={0.6} max={6} step={0.1} unit="mm" reset={D.routeWidth} onChange={(routeWidth) => update({ routeWidth })} />
        <Slider label="Raised by" value={s.routeHeight} min={0.2} max={5} step={0.1} unit="mm" reset={D.routeHeight} onChange={(routeHeight) => update({ routeHeight })} />
        <Switch label="Start and finish pins" checked={s.pins} onChange={(pins) => update({ pins })} />
      </Section>
      <Section title="Print size">
        <Slider label="Longest side" value={s.size} min={50} max={400} step={5} unit="mm" reset={D.size} onChange={(size) => update({ size })} />
        <Slider label="Base thickness" value={s.base} min={1} max={30} step={0.5} unit="mm" reset={D.base} onChange={(base) => update({ base })} />
        {terrain && (
          <p className="text-[12px] text-faint tabular-nums">
            {Math.round(terrain.widthMm)} × {Math.round(depth)} × {Math.round(height)} mm, 1:{Math.round(1000 / terrain.scale).toLocaleString("en-US")} scale{plate && ", with nameplate"}
          </p>
        )}
      </Section>
    </>
  );
}

const LAYER_LABELS: Record<FeatureKey, string> = { water: "Water", greenery: "Forest and parks", roads: "Roads and paths", buildings: "Buildings" };
const MODES: { value: RouteColorMode; label: string }[] = [
  { value: "solid", label: "Solid" }, { value: "elevation", label: "Height" }, { value: "grade", label: "Slope" },
  { value: "speed", label: "Speed" }, { value: "hr", label: "Heart" },
];

/** Bring the chosen theme into the strip on a phone, without moving the page. */
const intoView = (el: HTMLElement | null) => {
  const row = el?.parentElement;
  if (el && row) row.scrollLeft = el.offsetLeft - row.offsetLeft - (row.clientWidth - el.offsetWidth) / 2;
};

function StylePanel() {
  const s = useEditor((x) => x.settings), update = useEditor((x) => x.update);
  const terrain = useEditor((x) => x.terrain), track = useEditor((x) => x.track);
  const features = useEditor((x) => x.features), load = useEditor((x) => x.featuresLoad);
  const units = usePrefs((x) => x.units);
  const theme = themeById(s.theme);
  const color = s.routeColor ?? theme.route;
  const modes = MODES.filter((m) => m.value === "solid" || (terrain && track && metricSeries(m.value, terrain.series, track.hr)));
  const metric = terrain && track && metricSeries(s.routeColorMode, terrain.series, track.hr);
  const show = (v: number) => {
    if (s.routeColorMode === "elevation") return metres(v, units);
    if (s.routeColorMode === "grade") return `${v.toFixed(0)}%`;
    if (s.routeColorMode === "hr") return `${Math.round(v)} bpm`;
    return units === "metric" ? `${(v * 3.6).toFixed(1)} km/h` : `${(v * 2.237).toFixed(1)} mph`;
  };
  return (
    <>
      <Section title="Theme">
        <div className="-mx-1 grid grid-cols-4 gap-1 narrow:fade-x narrow:-mr-5 narrow:flex narrow:overflow-x-auto narrow:pr-5" role="radiogroup" aria-label="Theme">
          {THEMES.map((t) => (
            <button
              key={t.id} type="button" role="radio" aria-checked={t.id === s.theme}
              ref={t.id === s.theme ? intoView : undefined}
              // A new theme brings its own route colour along.
              onClick={() => update({ theme: t.id, routeColor: null })}
              className={cn("rounded-lg border border-transparent p-1 pb-1.5 narrow:w-[88px] narrow:shrink-0 text-[12px] text-soft transition-colors hover:text-ink", t.id === s.theme && "border-ink text-ink")}
            >
              <svg viewBox="0 0 90 56" className="mb-1.5 block w-full rounded-[5px]" aria-hidden="true" style={{ background: `linear-gradient(${t.background[0]}, ${t.background[1]})` }}>
                <path d="M6 46 30 20l12 12 12-16 30 30z" fill={t.ramp[Math.floor(t.ramp.length / 2)]} />
                <path d="m54 16 11 11-8-2-5 5-4-6z" fill={t.ramp[t.ramp.length - 1]} />
                <path d="M6 46h78v5H6z" fill={t.side} />
                <path d="M12 43c10 0 10-9 19-9s9 6 18 5 12-9 26 2" fill="none" stroke={t.route} strokeWidth="3" strokeLinecap="round" />
              </svg>
              {t.name}
            </button>
          ))}
        </div>
        <Switch label="Contour lines" hint="On screen and in images" checked={s.contours} onChange={(contours) => update({ contours })} />
        <Switch label="Distance rings" hint={terrain ? `One every ${ringStep(terrain, units).label}, on the floor` : undefined} checked={s.rings} onChange={(rings) => update({ rings })} />
      </Section>
      <Section title="Route colour">
        {modes.length > 1 && <Segmented label="Colour route by" value={s.routeColorMode} options={modes} onChange={(routeColorMode) => update({ routeColorMode })} />}
        {metric ? (
          <div>
            <div className="h-2 rounded-full" style={{ background: `linear-gradient(to right, ${metricRamp(s.routeColorMode)!.join(",")})` }} />
            <div className="mt-1 flex justify-between text-[12px] text-faint tabular-nums"><span>{show(metric.lo)}</span><span>{show(metric.hi)}</span></div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            {[...new Set([theme.route, "#ff9a5f", "#fc4c02", "#ffd23f", "#3fd0c9", "#4f8cff", "#ffffff"])].map((c) => (
              <button
                key={c} type="button" aria-label={`Route colour ${c}`} aria-pressed={c === color} onClick={() => update({ routeColor: c === theme.route ? null : c })}
                className="grid size-8 place-items-center rounded-full ring-1 ring-white/15 ring-inset transition-transform duration-150 hover:scale-110" style={{ background: c }}
              >
                {c === color && <Check size={15} strokeWidth={3} className={parseInt(c.slice(1, 3), 16) > 120 ? "text-black" : "text-white"} />}
              </button>
            ))}
            <label className="relative grid size-8 place-items-center rounded-full bg-raised text-soft hover:text-ink has-focus-visible:outline-2 has-focus-visible:outline-brand" title="Custom colour">
              <Plus size={15} />
              <input type="color" aria-label="Custom route colour" value={color} onChange={(e) => update({ routeColor: e.target.value })} className="absolute inset-0 size-full cursor-pointer opacity-0" />
            </label>
          </div>
        )}
      </Section>
      <Section title="Map layers" aside={load.state === "busy" && <span className="flex items-center gap-1.5 text-[12px] text-faint"><LoaderCircle size={13} className="animate-spin" /> Loading</span>}>
        {load.state === "error" && (
          <div className="flex items-center justify-between gap-3 text-[13px] text-danger">
            {load.message}
            <Button className="h-8" onClick={() => void retryFeatures()}><RotateCw size={13} /> Retry</Button>
          </div>
        )}
        {FEATURE_KEYS.map((k) => {
          const none = features && !features.layers[k].index.length;
          return (
            <Switch key={k} label={LAYER_LABELS[k]} swatch={theme.layers[k]} disabled={!!none} hint={none ? "None at this scale" : undefined}
              checked={s.layers[k] && !none} onChange={(on) => update({ layers: { ...s.layers, [k]: on } })} />
          );
        })}
        {s.layers.buildings && !!features?.layers.buildings.index.length && (
          <Slider label="Building height" value={s.buildingScale} min={0.5} max={8} step={0.1} unit="×" reset={D.buildingScale} onChange={(buildingScale) => update({ buildingScale })} />
        )}
      </Section>
    </>
  );
}

function TextPanel() {
  const { settings: s, update, set, placing, activeLabel, features, terrain, project } = useEditor(useShallow((x) => ({
    settings: x.settings, update: x.update, set: x.set, placing: x.placing, activeLabel: x.activeLabel, features: x.features, terrain: x.terrain, project: x.project,
  })));
  const units = usePrefs((x) => x.units);
  const [text, setText] = useState("");
  const place = () => {
    const t = text.trim();
    if (!t) return;
    // Clear the way to the model on a phone; placing the label brings this back.
    set({ placing: t, sheet: "closed" });
    setText("");
  };
  const edit = (id: string, patch: object) => update({ labels: s.labels.map((l) => (l.id === id ? { ...l, ...patch } : l)) });
  const peaks = features?.peaks.filter((p) => !s.labels.some((l) => l.text === p.name)) ?? [];
  return (
    <>
      <Section title="Nameplate">
        <Switch label="Show nameplate" hint="A raised title along the front edge" checked={s.plate} onChange={(plate) => update({ plate })} />
        {s.plate && (
          <div className="space-y-2">
            <TextField label="Nameplate title" value={s.plateTitle} placeholder={project?.name} maxLength={40} onCommit={(plateTitle) => update({ plateTitle })} />
            <TextField label="Nameplate second line" value={s.plateSubtitle} placeholder={terrain ? summary(terrain.stats, units) : ""} maxLength={60} onCommit={(plateSubtitle) => update({ plateSubtitle })} />
          </div>
        )}
      </Section>
      <Section title="Labels on the terrain">
        {placing ? (
          <div className="flex items-center justify-between gap-2 rounded-full border border-brand py-1 pr-1 pl-4 text-[13px]">
            <span><span className="pointer-coarse:hidden">Click</span><span className="pointer-fine:hidden">Tap</span> the model to place <strong className="font-semibold">{placing}</strong></span>
            <IconButton label="Cancel placing" className="size-7" onClick={() => set({ placing: null })}><X size={15} /></IconButton>
          </div>
        ) : (
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); place(); }}>
            <input aria-label="Label text" value={text} maxLength={40} placeholder="Base camp" onChange={(e) => setText(e.target.value)}
              className="h-10 min-w-0 flex-1 border-b border-line bg-transparent px-0.5 text-[13px] outline-none transition-colors placeholder:text-faint hover:border-faint focus:border-brand" />
            <Button type="submit" disabled={!text.trim()}>Place</Button>
          </form>
        )}
        {peaks.length > 0 && terrain && (
          <div>
            <p className="mb-2 text-[12px] text-faint">Nearby peaks</p>
            <div className="flex flex-wrap gap-1.5">
              {peaks.map((p) => (
                <button key={`${p.name}${p.u}`} type="button" className="inline-flex h-8 items-center gap-1.5 rounded-full border border-line px-3 text-[12px] text-soft transition-colors hover:border-faint hover:text-ink"
                  onClick={() => {
                    const id = Math.random().toString(36).slice(2, 10);
                    update({ labels: [...s.labels, { id, text: p.name, u: p.u, v: p.v, size: Math.round(terrain.size * 0.04), rotation: 0 }] });
                    set({ activeLabel: id });
                  }}>
                  <MapPin size={12} /> {p.name}{p.ele ? ` ${metres(p.ele, units)}` : ""}
                </button>
              ))}
            </div>
          </div>
        )}
        {s.labels.length > 0 && (
          <ul className="space-y-1">
            {s.labels.map((l) => {
              const active = l.id === activeLabel;
              return (
                <li key={l.id} className={cn("rounded-lg", active && "border border-line pb-4")}>
                  <div className="flex items-center">
                    <button type="button" aria-expanded={active} className="h-9 min-w-0 flex-1 truncate rounded-lg px-3 text-left text-[13px] text-soft hover:text-ink aria-expanded:font-medium aria-expanded:text-ink"
                      onClick={() => set({ activeLabel: active ? null : l.id })}>{l.text}</button>
                    <IconButton label={`Delete ${l.text}`} onClick={() => update({ labels: s.labels.filter((x) => x.id !== l.id) })}><Trash2 size={14} /></IconButton>
                  </div>
                  {active && (
                    <div className="space-y-3 px-3 pt-1">
                      <TextField label="Edit label" value={l.text} maxLength={40} onCommit={(t) => t.trim() && edit(l.id, { text: t.trim() })} />
                      <Slider label="Size" value={l.size} min={2} max={Math.round(s.size * 0.2)} step={0.5} unit="mm" onChange={(size) => edit(l.id, { size })} />
                      <Slider label="Rotation" value={l.rotation} min={-180} max={180} step={5} unit="°" reset={0} onChange={(rotation) => edit(l.id, { rotation })} />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        {s.labels.length > 0 && <p className="text-[12px] text-faint">Drag a label on the model to move it.</p>}
      </Section>
    </>
  );
}

/** Upright pictures and video on a phone, where they are about to be posted. */
const quick = (phone: boolean) => [
  { id: "3mf", title: "Print", detail: "Colour 3MF", Icon: Box },
  phone ? { id: "story", title: "Image", detail: "9:16 story", Icon: ImageIcon } : { id: "poster", title: "Image", detail: "4:5 poster", Icon: ImageIcon },
  phone ? { id: "flyover-story", title: "Video", detail: "14 s story", Icon: Clapperboard } : { id: "flyover", title: "Video", detail: "16 s flyover", Icon: Clapperboard },
];

/** An export started early would silently lack forests or water. */
const layersSettled = () =>
  new Promise<void>((done) => {
    const settled = () => ["ready", "error"].includes(useEditor.getState().featuresLoad.state);
    if (settled()) return done();
    const stop = useEditor.subscribe(() => {
      if (!settled()) return;
      stop();
      done();
    });
  });

function ExportPanel() {
  const ready = useEditor((s) => !!s.terrain && !!s.route && s.terrainLoad.state === "ready");
  const mapBusy = useEditor((s) => s.featuresLoad.state === "busy");
  const units = usePrefs((s) => s.units);
  const [busy, setBusy] = useState<{ id: string; progress: number } | null>(null);
  const [done, setDone] = useState<Result | null>(null);
  const phone = useMedia("(pointer: coarse)"), top = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!done) return;
    top.current?.scrollIntoView({ block: "start", behavior: "smooth" });
    return () => URL.revokeObjectURL(done.url);
  }, [done]);
  const abort = useRef<AbortController | null>(null);

  const run = async (id: string, fn: (job: Job) => ReturnType<ExportItem["run"]>) => {
    abort.current = new AbortController();
    setBusy({ id, progress: 0 });
    setDone(null);
    try {
      await layersSettled();
      const file = await fn({ units, signal: abort.current.signal, progress: (progress) => setBusy({ id, progress }) });
      // Sharing needs a fresh tap, so a phone gets the finished file with buttons instead.
      if (!canShare(file)) download(file);
      setDone({ id, ...file, url: URL.createObjectURL(file.blob) });
    } catch (e) {
      if ((e as Error).name !== "AbortError") toast.error((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <div ref={top} className="p-5 narrow:pt-2">
        {done && <Finished result={done} onClose={() => setDone(null)} />}
        <div className="grid grid-cols-3 gap-2">
          {quick(phone).map(({ id, title, detail, Icon }) => {
            const item = EXPORTS.flatMap((g) => g.items).find((i) => i.id === id)!;
            const mine = busy?.id === id;
            return (
              <button key={id} type="button" disabled={!ready || !!busy} onClick={() => run(id, item.run)}
                className={cn("relative flex h-[124px] flex-col items-start justify-between overflow-hidden rounded-xl border border-line p-3 text-left transition-colors duration-150 enabled:hover:border-ink enabled:hover:bg-ink enabled:hover:text-black", !mine && "disabled:opacity-45")}>
                {mine ? <LoaderCircle size={20} className="animate-spin" /> : done?.id === id ? <Check size={20} /> : <Icon size={20} strokeWidth={1.5} />}
                <span>
                  <span className="block text-[14px] font-medium">{title}</span>
                  <span className="block text-[12px] whitespace-nowrap opacity-65 wide:short:text-[11px]">{mine && busy.progress ? `${Math.round(busy.progress * 100)}%` : done?.id === id ? bytes(done.blob.size) : detail}</span>
                </span>
                {mine && <span className="absolute inset-x-0 bottom-0 h-0.5 origin-left bg-brand transition-transform duration-200" style={{ transform: `scaleX(${busy.progress || 0.1})` }} />}
              </button>
            );
          })}
        </div>
        <div className="mt-3">
          {busy?.id === "all" || busy?.id.startsWith("flyover") ? (
            <Progress value={busy.progress} onCancel={() => abort.current?.abort()} />
          ) : (
            <Button className="w-full" disabled={!ready || !!busy} onClick={() => run("all", exportAll)}>Download everything as a zip</Button>
          )}
        </div>
        <p className="mt-2.5 text-[12px] text-faint">
          {mapBusy ? "Map layers are still loading. Exports start once they are in." : done?.id === "all" ? `Ready, ${bytes(done.blob.size)}` : "Images and video use the look you see now."}
        </p>
      </div>
      {EXPORTS.map((g) => (
        <section key={g.name} className="border-t border-line px-3 py-4">
          <h2 className="mb-1.5 px-2 text-[15px] font-medium">{g.name}</h2>
          <ul>
            {g.items.map((item) => (
              <li key={item.id}>
                {busy?.id === item.id ? (
                  <div className="px-2 py-2.5"><Progress value={busy.progress} onCancel={g.name === "Video" ? () => abort.current?.abort() : undefined} /></div>
                ) : (
                  <button type="button" disabled={!ready || !!busy} onClick={() => run(item.id, item.run)}
                    className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left transition-colors duration-150 hover:bg-raised disabled:opacity-45">
                    <span className="min-w-0 flex-1">
                      <span className="block text-[13px] font-medium">{item.name}</span>
                      <span className="block text-[12px] text-faint">{done?.id === item.id ? `Ready, ${bytes(done.blob.size)}` : item.use}</span>
                    </span>
                    {done?.id === item.id ? <Check size={16} /> : <span className="text-[12px] text-soft">{item.ext}</span>}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}

/** What was just made, to look at and pass on. */
function Finished({ result, onClose }: { result: Result; onClose: () => void }) {
  const kind = result.blob.type.split("/")[0], shares = canShare(result);
  const media = "mx-auto max-h-56 max-w-full rounded-lg";
  return (
    <div role="status" className="mb-4 overflow-hidden rounded-xl border border-line bg-raised/50">
      {kind === "image" && <div className="p-3 pb-0"><img src={result.url} alt="Your export" className={media} /></div>}
      {kind === "video" && <div className="p-3 pb-0"><video src={result.url} className={media} autoPlay muted loop playsInline /></div>}
      <div className="flex items-center gap-2 p-3">
        <p className="min-w-0 flex-1 pl-1">
          <span className="block truncate text-[13px] font-medium">{result.filename}</span>
          <span className="block text-[12px] text-faint">{bytes(result.blob.size)}{!shares && ", saved to your downloads"}</span>
        </p>
        {shares && (
          <Button variant="primary" onClick={() => void share(result).catch((e) => {
            if ((e as Error).name !== "AbortError") download(result);
          })}><Share size={15} /> Share</Button>
        )}
        {shares ? <IconButton label="Save the file" onClick={() => download(result)}><Download size={16} /></IconButton>
          : <IconButton label="Close" onClick={onClose}><X size={16} /></IconButton>}
      </div>
    </div>
  );
}

function Progress({ value, onCancel }: { value: number; onCancel?: () => void }) {
  return (
    <div className="flex items-center gap-3">
      <div role="progressbar" aria-label="Export progress" aria-valuenow={Math.round(value * 100)} aria-valuemin={0} aria-valuemax={100} className="h-px flex-1 overflow-hidden bg-line">
        <div className={cn("h-full origin-left bg-brand transition-transform duration-200", !value && "animate-pulse")} style={{ transform: `scaleX(${value || 0.25})` }} />
      </div>
      {value > 0 && <span className="w-9 text-right text-[12px] text-soft tabular-nums">{Math.round(value * 100)}%</span>}
      {onCancel && <Button variant="ghost" className="h-7 px-2 text-[12px]" onClick={onCancel}>Cancel</Button>}
    </div>
  );
}

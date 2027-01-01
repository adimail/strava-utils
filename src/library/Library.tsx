import { Link, useNavigate } from "@tanstack/react-router";
import { LoaderCircle, Trash2, Upload } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { date, km, metres } from "@/app/format";
import { importFiles, importSample, SAMPLES } from "@/app/import";
import { usePrefs } from "@/app/prefs";
import { listProjects, loadProject, type ProjectMeta, removeProject, saveProject } from "@/app/projects";
import { ACCEPTED_EXTENSIONS } from "@/engine/parse";
import { cn } from "@/ui/cn";
import { IconButton } from "@/ui/controls";
import { Logo } from "@/ui/Logo";

export function Header() {
  return (
    <header className="mx-auto flex h-16 w-full max-w-[1120px] items-center gap-6 px-5">
      <Link to="/" className="flex items-center gap-2.5 text-[15px] font-semibold"><Logo className="size-7" /> Topographer</Link>
      <Link to="/about" className="ml-auto text-[14px] text-soft hover:text-ink">How it works</Link>
    </header>
  );
}

export function Library() {
  const navigate = useNavigate();
  const input = useRef<HTMLInputElement>(null);
  const [projects, setProjects] = useState<ProjectMeta[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const units = usePrefs((s) => s.units);

  const refresh = useCallback(() => void listProjects().then(setProjects).catch(() => setProjects([])), []);
  useEffect(refresh, [refresh]);
  // The editor is the next stop for everyone: have it ready.
  useEffect(() => {
    const t = setTimeout(() => void import("@/editor/Viewer"), 600);
    return () => clearTimeout(t);
  }, []);

  const open = (id: string) => void navigate({ to: "/topographer/$id", params: { id } });
  const add = useCallback(async (files: File[]) => {
    if (!files.length) return;
    setBusy("files");
    const ids = await importFiles(files);
    setBusy(null);
    if (ids.length === 1) return open(ids[0]);
    if (ids.length) toast.success(`${ids.length} routes added`);
    refresh();
  }, [refresh]);

  // Accept a drop anywhere on the page.
  useEffect(() => {
    let depth = 0;
    const files = (e: DragEvent) => !!e.dataTransfer?.types.includes("Files");
    const enter = (e: DragEvent) => { if (files(e)) { depth++; setOver(true); } };
    const leave = (e: DragEvent) => { if (files(e) && --depth <= 0) { depth = 0; setOver(false); } };
    const hover = (e: DragEvent) => files(e) && e.preventDefault();
    const drop = (e: DragEvent) => {
      if (!files(e)) return;
      e.preventDefault();
      depth = 0;
      setOver(false);
      void add([...e.dataTransfer!.files]);
    };
    addEventListener("dragenter", enter);
    addEventListener("dragleave", leave);
    addEventListener("dragover", hover);
    addEventListener("drop", drop);
    return () => {
      removeEventListener("dragenter", enter);
      removeEventListener("dragleave", leave);
      removeEventListener("dragover", hover);
      removeEventListener("drop", drop);
    };
  }, [add]);

  const remove = async (p: ProjectMeta) => {
    const full = await loadProject(p.id);
    await removeProject(p.id);
    refresh();
    toast((t) => (
      <span className="flex items-center gap-4">
        Deleted {p.name}
        {full && <button type="button" className="font-semibold text-brand" onClick={() => { toast.dismiss(t.id); void saveProject(full.meta, full.track).then(refresh); }}>Undo</button>}
      </span>
    ), { duration: 7000 });
  };

  const sample = async (file: string) => {
    setBusy(file);
    try {
      open(await importSample(file));
    } catch (e) {
      toast.error((e as Error).message);
      setBusy(null);
    }
  };

  return (
    <>
      <Header />
      <main className="mx-auto w-full max-w-[1120px] px-5 pb-24">
        <div className="grid items-center gap-10 pt-8 pb-16 lg:grid-cols-[1fr_1.05fr] lg:gap-14 lg:pt-14">
          <div>
            <h1 className="text-[clamp(2.4rem,5.6vw,4rem)] leading-[1.02] font-bold tracking-[-0.035em] text-balance">Turn your paths into 3D landscapes</h1>
            <p className="mt-5 max-w-[46ch] text-[17px] text-soft">Drop in a ride, run or hike. Get a model of the land you crossed, ready to print, share or animate.</p>
            <button
              type="button" disabled={!!busy} onClick={() => input.current?.click()}
              className={cn(
                "mt-8 flex w-full items-center gap-4 rounded-2xl border-2 border-dashed border-line bg-panel p-5 text-left transition-colors duration-150 hover:border-brand hover:bg-raised",
                over && "border-brand bg-raised",
              )}
            >
              <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-brand text-black">
                {busy === "files" ? <LoaderCircle className="animate-spin" size={22} /> : <Upload size={22} />}
              </span>
              <span>
                <span className="block text-[16px] font-semibold">{over ? "Drop to import" : busy === "files" ? "Reading your route" : "Choose a file or drop it here"}</span>
                <span className="block text-[13px] text-soft">GPX, TCX, FIT, KML or GeoJSON from Strava, Garmin, Komoot</span>
              </span>
            </button>
            <input ref={input} type="file" multiple hidden accept={ACCEPTED_EXTENSIONS.join(",")} onChange={(e) => { void add([...(e.target.files ?? [])]); e.target.value = ""; }} />
            <p className="mt-3 text-[13px] text-faint">Your files stay in this browser. Only map tiles for the area are downloaded.</p>
          </div>
          <button type="button" disabled={!!busy} onClick={() => sample("grand-canyon")} className="group relative block overflow-hidden rounded-3xl bg-panel" aria-label="Open the Grand Canyon sample">
            <img src="/samples/hero.webp" alt="3D model of the Grand Canyon with the Rim to Rim trail raised in turquoise" width={1200} height={1000} fetchPriority="high" className="aspect-[6/5] w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.02]" />
          </button>
        </div>

        {!!projects?.length && (
          <section className="mb-16">
            <h2 className="mb-5 text-xl font-semibold tracking-tight">Your routes</h2>
            <ul className="grid gap-x-5 gap-y-7 sm:grid-cols-2 lg:grid-cols-3">
              {projects.map((p) => (
                <li key={p.id} className="group relative">
                  <Link to="/topographer/$id" params={{ id: p.id }} className="block rounded-2xl">
                    <div className="grid aspect-[16/11] place-items-center overflow-hidden rounded-2xl bg-panel">
                      {p.thumbnail
                        ? <img src={p.thumbnail} alt="" className="size-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]" />
                        : <svg viewBox="0 0 100 100" className="h-full p-5" fill="none" aria-hidden="true"><path d={p.outline} className="stroke-brand" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" /></svg>}
                    </div>
                    <p className="mt-3 truncate pr-10 font-medium">{p.name}</p>
                    <p className="text-[13px] text-faint tabular-nums">
                      {km(p.stats.distance, units)}, {metres(p.stats.gain, units)} climb{p.stats.startTime ? `, ${date(p.stats.startTime)}` : ""}
                    </p>
                  </Link>
                  <IconButton label={`Delete ${p.name}`} className="absolute right-0 bottom-1.5 lg:opacity-0 lg:group-focus-within:opacity-100 lg:group-hover:opacity-100" onClick={() => void remove(p)}><Trash2 size={16} /></IconButton>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section>
          <h2 className="mb-5 text-xl font-semibold tracking-tight">{projects?.length ? "Sample routes" : "No file handy? Try one of these"}</h2>
          <ul className="grid gap-5 sm:grid-cols-3">
            {SAMPLES.map((s) => (
              <li key={s.file}>
                <button type="button" disabled={!!busy} onClick={() => sample(s.file)} className="group block w-full rounded-2xl text-left">
                  <div className="relative aspect-[16/11] overflow-hidden rounded-2xl bg-panel">
                    <img src={`/samples/${s.file}.webp`} alt="" loading="lazy" className="size-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]" />
                    {busy === s.file && <div className="absolute inset-0 grid place-items-center bg-black/45"><LoaderCircle className="animate-spin" /></div>}
                  </div>
                  <p className="mt-3 font-medium">{s.name}</p>
                  <p className="text-[13px] text-faint">{s.detail}</p>
                </button>
              </li>
            ))}
          </ul>
        </section>
      </main>
    </>
  );
}

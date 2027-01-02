import { Link, useNavigate } from "@tanstack/react-router";
import { LoaderCircle, Trash2, Upload } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { asset } from "@/app/asset";
import { date, km, metres } from "@/app/format";
import { importSample, SAMPLES } from "@/app/import";
import { useImporter } from "@/app/Importer";
import { usePrefs } from "@/app/prefs";
import { listProjects, loadProject, type ProjectMeta, removeProject, saveProject } from "@/app/projects";
import { ACCEPTED_EXTENSIONS } from "@/engine/parse";
import { cn } from "@/ui/cn";
import { IconButton } from "@/ui/controls";
import { Apps, APPS } from "./Apps";
import { Footer } from "./Footer";
import { Hero } from "./Hero";
import { Watch } from "./Watch";
import { Logo } from "@/ui/Logo";

export function Header({ over }: { over?: boolean }) {
  const link = "text-soft transition-colors hover:text-ink [&.active]:text-ink";
  return (
    <header className={cn("z-20 flex h-20 w-full items-center justify-center gap-7 text-[14px]", over && "absolute inset-x-0 top-0")}>
      <Link to="/" className="flex items-center gap-2.5 text-[15px] font-medium"><Logo className="size-7" /> Topographer</Link>
      <Link to="/about" className={link}>How it works</Link>
    </header>
  );
}

/** Real exports from the app, at the size someone would see them. */
function Outputs() {
  const frame = "overflow-hidden rounded-2xl";
  return (
    <section>
      <h2 className="max-w-[18ch] text-[clamp(1.9rem,3.6vw,3rem)] leading-[1.06] tracking-[-0.03em] text-balance">One file in. Something worth keeping out.</h2>
      <div className="mt-7 grid gap-x-6 gap-y-10 md:grid-cols-[1.45fr_1fr]">
        <figure>
          <div className={frame}>
            <video src={asset("samples/flyover.mp4")} poster={asset("samples/flyover.webp")} className="aspect-video w-full object-cover" muted playsInline preload="none"
              ref={(v) => {
                if (!v || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
                const seen = new IntersectionObserver(([e]) => (e.isIntersecting ? void v.play().catch(() => {}) : v.pause()));
                seen.observe(v);
                return () => seen.disconnect();
              }} loop aria-label="Flyover video of a trail up Mount Fuji" />
          </div>
          <Caption title="Fly the route">A smooth video that follows your track, ready to post.</Caption>
          <div className={`mt-10 ${frame}`}><img src={asset("samples/print.webp")} alt="Model of the Grand Canyon with a raised route and nameplate" loading="lazy" width={1280} height={720} className="aspect-video w-full object-cover" /></div>
          <Caption title="Print it">A solid model in real millimetres, with every colour as its own part.</Caption>
        </figure>
        <figure className="flex flex-col">
          <div className={`min-h-0 flex-1 max-md:aspect-[3/4] max-md:flex-none ${frame}`}><img src={asset("samples/poster.webp")} alt="Poster of the Katraj to Sinhagad trail with its distance and climb" loading="lazy" width={1080} height={1920} className="size-full object-cover object-bottom" /></div>
          <Caption title="Hang it up">Posters, stories and wallpapers up to 4K, titled with your numbers.</Caption>
        </figure>
      </div>
    </section>
  );
}

const Caption = ({ title, children }: { title: string; children: string }) => (
  <figcaption className="mt-4"><span className="block text-[17px]">{title}</span><span className="text-[14px] text-soft">{children}</span></figcaption>
);

const SEEN = "topographer-has-routes";
// iOS greys out every file whose extension it does not know, .gpx and .fit included.
const ACCEPT = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  ? undefined : ACCEPTED_EXTENSIONS.join(",");

export function Library() {
  const navigate = useNavigate();
  const input = useRef<HTMLInputElement>(null);
  const [projects, setProjects] = useState<ProjectMeta[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const units = usePrefs((s) => s.units);
  // Known before the database answers, so the page does not jump.
  const [returning] = useState(() => !!localStorage.getItem(SEEN));

  const refresh = useCallback(() => void listProjects().then(setProjects).catch(() => setProjects([])), []);
  useEffect(() => {
    if (projects) projects.length ? localStorage.setItem(SEEN, "1") : localStorage.removeItem(SEEN);
  }, [projects]);
  // The editor is the next stop for everyone: have it ready.
  useEffect(() => {
    const t = setTimeout(() => void import("@/editor/Viewer"), 600);
    return () => clearTimeout(t);
  }, []);

  const open = (id: string) => void navigate({ to: "/topographer/$id", params: { id } });
  const { busy: reading, added, add } = useImporter();
  useEffect(refresh, [refresh, added]);
  const choose = async (files: File[]) => {
    const id = await add(files);
    if (id) open(id);
  };

  const remove = async (p: ProjectMeta) => {
    const full = await loadProject(p.id);
    await removeProject(p.id);
    refresh();
    toast((t) => (
      <span className="flex items-center gap-4">
        Deleted {p.name}
        {full && <button type="button" className="font-medium text-brand" onClick={() => { toast.dismiss(t.id); void saveProject(full.meta, full.track).then(refresh); }}>Undo</button>}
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

  const has = projects ? projects.length > 0 : returning;
  return (
    <div className="relative overflow-x-clip">
      <Header over />
      <main>
        <Hero compact={returning}>
          <h1 className="text-[clamp(2.5rem,5.2vw,4.25rem)] leading-[1.02] font-normal tracking-[-0.035em] text-balance">Turn your paths into 3D landscapes</h1>
          <p className="mt-5 max-w-[42ch] text-[17px] leading-snug text-soft text-balance">Drop in a ride, run or hike. Get the land you crossed as a model to print, share or animate.</p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-2.5">
            <button type="button" disabled={!!busy || reading} onClick={() => input.current?.click()}
              className="inline-flex h-12 items-center gap-2.5 rounded-full bg-ink px-6 text-[15px] font-medium text-black transition-colors hover:bg-white disabled:opacity-60">
              {reading ? <LoaderCircle className="animate-spin" size={18} /> : <Upload size={18} strokeWidth={1.75} />}
              {reading ? "Reading your route" : "Choose a file"}
            </button>
            <button type="button" disabled={!!busy} onClick={() => sample("mount-fuji")}
              className="inline-flex h-12 items-center gap-2.5 rounded-full border border-white/25 bg-black/40 px-6 text-[15px] transition-colors hover:border-white disabled:opacity-60">
              {busy === "mount-fuji" && <LoaderCircle className="animate-spin" size={18} />} Try Mount Fuji
            </button>
          </div>
          <p className="mt-5 text-[14px] text-soft text-balance">Works with GPX files from {APPS.slice(0, 3).map((a) => a.name).join(", ")} and your other favourite fitness apps.</p>
          <p className="mt-1 text-[13px] text-faint">Your file stays in this browser.</p>
        </Hero>
        <input ref={input} type="file" multiple hidden accept={ACCEPT} onChange={(e) => { void choose([...(e.target.files ?? [])]); e.target.value = ""; }} />

        <div className="relative mx-auto w-full max-w-[1240px] px-5 pt-2 pb-20 sm:px-8">
          {has && (
            <section className="mb-14 min-h-64">
              <h2 className="text-[26px] font-normal tracking-tight">Your routes</h2>
              <ul className="mt-6 grid gap-x-6 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">
                {projects?.map((p) => (
                  <li key={p.id} className="group relative">
                    <Link to="/topographer/$id" params={{ id: p.id }} className="block">
                      <div className="grid aspect-[16/11] place-items-center overflow-hidden rounded-2xl">
                        {p.thumbnail
                          ? <img src={p.thumbnail} alt="" className="size-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]" />
                          : <svg viewBox="0 0 100 100" className="h-full p-5" fill="none" aria-hidden="true"><path d={p.outline} className="stroke-brand" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" /></svg>}
                      </div>
                      <p className="mt-3.5 truncate pr-10 text-[16px]">{p.name}</p>
                      <p className="mt-0.5 text-[13px] text-faint tabular-nums">
                        {km(p.stats.distance, units)}, {metres(p.stats.gain, units)} climb{p.stats.startTime ? `, ${date(p.stats.startTime)}` : ""}
                      </p>
                    </Link>
                    <IconButton label={`Delete ${p.name}`} className="absolute right-0 bottom-1.5 lg:opacity-0 lg:group-focus-within:opacity-100 lg:group-hover:opacity-100" onClick={() => void remove(p)}><Trash2 size={16} strokeWidth={1.75} /></IconButton>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {!has && (
            <div className="mb-20 space-y-20 sm:mb-28 sm:space-y-28">
              <Watch />
              <Outputs />
              <Apps />
            </div>
          )}

          <section>
            <h2 className="text-[26px] leading-[1.15] font-normal tracking-tight text-balance">{has ? "Sample routes" : "No file handy? Start with one of these"}</h2>
            <ul className="mt-6 grid gap-6 max-sm:-mx-5 max-sm:flex max-sm:snap-x max-sm:snap-mandatory max-sm:scroll-px-5 max-sm:gap-4 max-sm:overflow-x-auto max-sm:px-5 max-sm:[scrollbar-width:none] sm:grid-cols-3">
              {SAMPLES.map((s) => (
                <li key={s.file} className="max-sm:w-[78%] max-sm:shrink-0 max-sm:snap-start">
                  <button type="button" disabled={!!busy} onClick={() => sample(s.file)} className="group block w-full text-left">
                    <div className="relative aspect-[16/11] overflow-hidden rounded-2xl">
                      <img src={asset(`samples/${s.file}.webp`)} alt="" loading="lazy" width={800} height={550} className="size-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]" />
                      {busy === s.file && <div className="absolute inset-0 grid place-items-center bg-black/55"><LoaderCircle className="animate-spin" /></div>}
                    </div>
                    <p className="mt-3.5 text-[16px]">{s.name}</p>
                    <p className="mt-0.5 text-[13px] text-faint">{s.detail}</p>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </main>
      <Footer />
    </div>
  );
}

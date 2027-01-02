import { Pause, Play } from "lucide-react";
import { useEffect, useMemo, useRef } from "react";
import { duration, km, metres, speed } from "@/app/format";
import { usePrefs } from "@/app/prefs";
import { IconButton } from "@/ui/controls";
import { themeById } from "@/engine/themes";
import { indexAt } from "./ground";
import { useEditor } from "./store";

const W = 1000, H = 100;

export function Profile() {
  const terrain = useEditor((s) => s.terrain), sport = useEditor((s) => s.project?.sport), track = useEditor((s) => s.track);
  const playing = useEditor((s) => s.playing), set = useEditor((s) => s.set);
  const units = usePrefs((s) => s.units);
  const color = useEditor((s) => s.settings.routeColor ?? themeById(s.settings.theme).route);
  const line = useRef<HTMLDivElement>(null), past = useRef<SVGGElement>(null), readout = useRef<HTMLDivElement>(null), totals = useRef<HTMLDListElement>(null);

  const path = useMemo(() => {
    if (!terrain) return "";
    const { ele, dist } = terrain.series, total = dist[dist.length - 1] || 1;
    const { minEle: lo, maxEle: hi } = terrain.stats;
    // Min and max per column keep every summit even on very long tracks.
    const N = 400, range = Math.max(hi - lo, 1);
    let d = "", i = 0;
    for (let c = 0; c < N; c++) {
      const edge = ((c + 1) / N) * total;
      let sum = 0, n = 0;
      while (i < ele.length && dist[i] <= edge) {
        sum += ele[i++];
        n++;
      }
      const e = n ? sum / n : ele[Math.min(i, ele.length - 1)];
      d += `${c ? "L" : "M"}${((c / (N - 1)) * W).toFixed(1)} ${(H - 6 - ((e - lo) / range) * (H - 18)).toFixed(1)}`;
    }
    return d;
  }, [terrain]);

  // The cursor can move at 120 Hz: write to the DOM directly.
  useEffect(() => {
    const draw = () => {
      const { cursor, terrain: t, track: tr } = useEditor.getState();
      const on = cursor !== null && t && tr;
      if (line.current) line.current.style.opacity = on ? "1" : "0";
      if (readout.current) readout.current.hidden = !on;
      if (totals.current) totals.current.style.visibility = on ? "hidden" : "visible";
      if (past.current) past.current.style.clipPath = `inset(0 ${on ? 100 - cursor * 100 : 0}% 0 0)`;
      if (!on || !line.current || !readout.current) return;
      line.current.style.left = `${cursor * 100}%`;
      const i = Math.round(indexAt(t.series.dist, cursor)), g = t.series.grade[i];
      const parts = [km(t.series.dist[i], units), metres(t.series.ele[i], units), `${g > 0 ? "+" : ""}${g.toFixed(0)}%`];
      if (t.series.speed) parts.push(speed(t.series.speed[i], units, sport));
      if (!Number.isNaN(tr.hr[i])) parts.push(`${Math.round(tr.hr[i])} bpm`);
      readout.current.textContent = parts.join("   ");
    };
    draw();
    return useEditor.subscribe((s, p) => s.cursor !== p.cursor && draw());
  }, [units, sport]);

  if (!terrain || !track) return <div className="h-[132px] shrink-0 border-t border-line bg-panel narrow:h-[116px] short:h-12" />;
  const { stats } = terrain;
  const scrub = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    set({ cursor: Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) });
  };
  const facts: [string, string][] = [
    ["Distance", km(stats.distance, units)], ["Climb", metres(stats.gain, units)], ["Highest", metres(stats.maxEle, units)],
    ...(stats.movingTime ? [["Moving time", duration(stats.movingTime)], ["Average", speed(stats.distance / stats.movingTime, units, sport)]] as [string, string][] : []),
    ...(stats.avgHr ? [["Heart rate", `${Math.round(stats.avgHr)} bpm`]] as [string, string][] : []),
  ];
  return (
    <section id="profile" aria-label="Elevation profile" className="relative shrink-0 border-t border-line bg-panel">
      <div className="relative flex h-12 items-center gap-3 px-3 narrow:h-15 narrow:gap-4 narrow:px-4">
        <IconButton label={playing ? "Pause flyover (Space)" : "Play flyover (Space)"} className="border border-line text-ink hover:border-faint" onClick={() => set({ playing: !playing })}>
          {playing ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" />}
        </IconButton>
        <dl ref={totals} className="fade-x flex min-w-0 flex-1 gap-6 overflow-x-auto pr-7 whitespace-nowrap">
          {facts.map(([k, v]) => (
            <div key={k} className="flex items-baseline gap-2 text-[13px] narrow:flex-col narrow:gap-0 narrow:leading-[1.35]"><dt className="text-faint narrow:text-[11px]">{k}</dt><dd className="font-medium tabular-nums">{v}</dd></div>
          ))}
        </dl>
        <div ref={readout} hidden className="pointer-events-none absolute left-15 narrow:left-17 text-[13px] font-medium whitespace-pre tabular-nums" />
      </div>
      <div
        className="relative h-[84px] cursor-crosshair touch-none narrow:h-14 short:hidden"
        onPointerMove={(e) => (!playing || e.buttons) && scrub(e)}
        onPointerDown={scrub}
        onPointerLeave={() => !playing && set({ cursor: null })}
      >
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="size-full" role="img" aria-label={`Elevation from ${metres(stats.minEle, units)} to ${metres(stats.maxEle, units)}`}>
          <path d={path} fill="none" className="stroke-faint/50" strokeWidth="1.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          <g ref={past} className="transition-colors duration-500" style={{ color }}>
            <rect width={W} height={H} fill="none" />
            <path d={`${path}L${W} ${H}L0 ${H}Z`} fill="currentColor" fillOpacity="0.14" />
            <path d={path} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          </g>
        </svg>
        <div ref={line} className="pointer-events-none absolute inset-y-0 w-px bg-ink opacity-0" />
      </div>
    </section>
  );
}

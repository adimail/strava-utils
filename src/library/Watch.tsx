import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { asset } from "@/app/asset";
import { useMedia } from "@/ui/useMedia";

/** Chapter starts in seconds; they follow the scenes in video/main.ts. */
const STEPS = [
  { at: 0, title: "Add your file", text: "Export a GPX from your fitness app and drop it in. The land around it builds itself." },
  { at: 6.2, title: "Make it yours", text: "Pick a look, a shape and a title. Then press play and fly your route." },
  { at: 13.2, title: "Keep it", text: "Print it, post the video or hang up the poster." },
];
const LENGTH = 18;

/** The explainer, with its chapters as steps that fill up as it plays. */
export function Watch() {
  const video = useRef<HTMLVideoElement>(null), bars = useRef<(HTMLSpanElement | null)[]>([]);
  const tall = useMedia("(max-width: 640px)");
  const [playing, setPlaying] = useState(false), [step, setStep] = useState(0);
  // A pause by hand sticks; scrolling past and back does not undo it.
  const held = useRef(matchMedia("(prefers-reduced-motion: reduce)").matches);

  useEffect(() => {
    const v = video.current!;
    let raf = 0;
    const tick = () => {
      const t = v.currentTime, now = STEPS.reduce((a, s, i) => (t >= s.at ? i : a), 0);
      setStep(now);
      bars.current.forEach((b, i) => {
        const from = STEPS[i].at, to = STEPS[i + 1]?.at ?? LENGTH;
        if (b) b.style.transform = `scaleX(${Math.max(0, Math.min(1, (t - from) / (to - from)))})`;
      });
      raf = v.paused ? 0 : requestAnimationFrame(tick);
    };
    const on = () => {
      setPlaying(!v.paused);
      raf ||= requestAnimationFrame(tick);
    };
    const seen = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) v.pause();
      else if (!held.current) void v.play().catch(() => {});
    }, { threshold: 0.35 });
    for (const e of ["play", "pause", "seeked"]) v.addEventListener(e, on);
    seen.observe(v);
    return () => {
      seen.disconnect();
      cancelAnimationFrame(raf);
      for (const e of ["play", "pause", "seeked"]) v.removeEventListener(e, on);
    };
  }, [tall]);

  const toggle = () => {
    const v = video.current!;
    held.current = !v.paused;
    if (v.paused) void v.play().catch(() => {});
    else v.pause();
  };
  const jump = (at: number) => {
    const v = video.current!;
    v.currentTime = at + 0.05;
    held.current = false;
    void v.play().catch(() => {});
  };

  const name = tall ? "how-tall" : "how";
  return (
    <section aria-label="How it works">
      <div className="relative overflow-hidden rounded-2xl bg-black ring-1 ring-line/70">
        <video
          key={name} ref={video} src={asset(`samples/${name}.mp4`)} poster={asset(`samples/${name}.jpg`)} muted loop playsInline preload="metadata"
          className={tall ? "block aspect-[4/5] w-full" : "block aspect-video w-full"} onClick={toggle}
          aria-label="An 18 second tour: a route file becomes a 3D landscape, changes its look, is flown over, and ends up as a print, a video and a poster"
        />
        <button type="button" aria-label={playing ? "Pause the video" : "Play the video"} onClick={toggle}
          className="absolute right-3 bottom-3 grid size-11 place-items-center rounded-full border border-white/15 bg-black/55 text-white backdrop-blur-md transition-colors hover:bg-black/80">
          {playing ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" className="translate-x-px" />}
        </button>
      </div>
      <ol className="mt-6 grid gap-x-6 gap-y-2 sm:grid-cols-3">
        {STEPS.map((s, i) => (
          <li key={s.title}>
            <button type="button" onClick={() => jump(s.at)} aria-current={i === step ? "step" : undefined} className="group block w-full py-3 text-left">
              <span className="block h-0.5 overflow-hidden rounded-full bg-line"><span ref={(el) => { bars.current[i] = el; }} className="block h-full origin-left bg-brand" style={{ transform: "scaleX(0)" }} /></span>
              <span className="mt-4 block text-[17px] text-soft transition-colors group-hover:text-ink group-aria-[current=step]:text-ink">{s.title}</span>
              <span className="mt-1 block max-w-[36ch] text-[14px] text-faint">{s.text}</span>
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}

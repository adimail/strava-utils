import { type ReactNode, useEffect, useRef, useState } from "react";
import { metres } from "@/app/format";
import { usePrefs } from "@/app/prefs";
import { startHero } from "./heroScene";

/** Full-width opening: copy on top, the mountain rising underneath it. */
export function Hero({
  children,
  compact,
}: {
  children: ReactNode;
  compact: boolean;
}) {
  const canvas = useRef<HTMLCanvasElement>(null),
    copy = useRef<HTMLDivElement>(null);
  const summit = useRef<HTMLDivElement>(null),
    start = useRef<HTMLDivElement>(null);
  const [live, setLive] = useState(false);
  // Without graphics the copy stands alone, with no empty space kept for the mountain.
  const [failed, setFailed] = useState(false);
  const units = usePrefs((s) => s.units);

  useEffect(() => {
    let stop = () => {},
      gone = false;
    const c = canvas.current!;
    void startHero(
      c,
      () =>
        copy.current!.offsetTop +
        copy.current!.offsetHeight +
        Math.max(36, c.clientHeight * 0.055),
      (f) => {
        const put = (
          el: HTMLElement | null,
          [x, y]: [number, number],
          on: boolean,
        ) => {
          if (!el) return;
          el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
          el.style.opacity = on ? "1" : "0";
        };
        put(start.current, f.start, f.drawn > 0);
        put(summit.current, f.summit, f.drawn > 0.55);
      },
    )
      .then((s) => {
        if (gone) return s();
        stop = s;
        setLive(true);
      })
      .catch((e) => {
        console.error(e);
        if (!gone) setFailed(true);
      });
    return () => {
      gone = true;
      stop();
    };
  }, []);

  return (
    <div
      className={
        failed
          ? "relative pb-16"
          : compact
            ? "relative h-[clamp(600px,80svh,760px)] max-sm:h-[700px]"
            : "relative h-[clamp(620px,88svh,820px)] max-sm:h-[700px]"
      }
    >
      <canvas
        ref={canvas}
        aria-hidden="true"
        className={`absolute inset-0 size-full transition-opacity duration-700 ${live ? "opacity-100" : "opacity-0"}`}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-linear-to-b from-transparent to-ground"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden text-[12px] text-soft max-md:hidden"
      >
        <div
          ref={start}
          className="absolute top-0 left-0 opacity-0 transition-opacity duration-500"
        >
          <span className="absolute -top-2 -left-2 size-4 rounded-full border border-brand" />
          <span className="absolute top-0 left-2 h-px w-20 bg-brand/70" />
          <span className="absolute -top-3 left-[92px] whitespace-nowrap">
            Yoshida trailhead
          </span>
        </div>
        <div
          ref={summit}
          className="absolute top-0 left-0 opacity-0 transition-opacity duration-500"
        >
          <span className="absolute -top-2 -left-2 size-4 rounded-full border border-ink" />
          <span className="absolute top-0 left-2 h-px w-28 bg-ink/50" />
          <span className="absolute -top-2.5 left-[130px] whitespace-nowrap">
            Mount Fuji, {metres(3776, units)}
          </span>
        </div>
      </div>
      <div
        ref={copy}
        className="relative z-10 mx-auto flex max-w-[760px] flex-col items-center px-5 pt-[clamp(96px,12svh,120px)] text-center"
      >
        {children}
      </div>
    </div>
  );
}

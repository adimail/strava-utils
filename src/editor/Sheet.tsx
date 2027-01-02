import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { cn } from "@/ui/cn";
import { useMedia, WIDE } from "@/ui/useMedia";
import { type Sheet as Snap, useEditor } from "./store";

const ORDER: Snap[] = ["closed", "half", "full"];

/**
 * Holds the settings. Beside the model on a wide screen; on a phone, a sheet
 * that slides up over the elevation profile and can be dragged to size.
 */
export function Sheet({ children, label }: { children: ReactNode; label: string }) {
  const wide = useMedia(WIDE);
  const snap = useEditor((s) => s.sheet), tab = useEditor((s) => s.tab), set = useEditor((s) => s.set);
  const body = useRef<HTMLDivElement>(null), scroller = useRef<HTMLDivElement>(null);
  const drag = useRef<{ y: number; from: number; at: number; time: number; speed: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  const [screen, setScreen] = useState(() => innerHeight);
  useEffect(() => {
    const on = () => setScreen(innerHeight);
    addEventListener("resize", on);
    return () => removeEventListener("resize", on);
  }, []);

  const heights: Record<Snap, number> = {
    closed: 0,
    half: Math.round(Math.min(380, screen * 0.44)),
    full: Math.round(screen * 0.74),
  };

  /** Size the sheet and tell the stage how much of it is now hidden. */
  const apply = (h: number) => {
    const el = body.current;
    if (!el) return;
    el.style.height = `${h}px`;
    const profile = document.getElementById("profile")?.offsetHeight ?? 0;
    set({ cover: Math.max(0, h - profile) });
  };
  useLayoutEffect(() => {
    if (!wide) return apply(heights[snap]);
    if (body.current) body.current.style.height = "";
    set({ cover: 0 });
  }, [wide, snap, screen]);
  useEffect(() => {
    scroller.current?.scrollTo(0, 0);
  }, [tab]);

  const move = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const h = Math.max(0, Math.min(heights.full, d.from + d.y - e.clientY)), now = performance.now();
    d.speed = (h - d.at) / Math.max(1, now - d.time);
    d.at = h;
    d.time = now;
    apply(h);
  };
  const end = () => {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    setDragging(false);
    // A tap on the handle toggles; a flick carries on in its direction.
    const aim = d.at + d.speed * 180;
    const next = Math.abs(d.at - d.from) < 4 ? (snap === "full" ? "half" : "full")
      : ORDER.reduce((a, b) => (Math.abs(heights[b] - aim) < Math.abs(heights[a] - aim) ? b : a));
    apply(heights[next]);
    set({ sheet: next });
  };

  const hidden = !wide && snap === "closed" && !dragging;
  return (
    <div
      ref={body} inert={hidden}
      className={cn(
        "flex min-h-0 flex-1 flex-col bg-panel",
        "narrow:absolute narrow:inset-x-0 narrow:bottom-full narrow:z-10 narrow:overflow-hidden narrow:rounded-t-2xl narrow:shadow-[0_-1px_0_var(--color-line),0_-24px_48px_rgb(0_0_0/0.35)]",
        !dragging && "narrow:transition-[height] narrow:duration-300 narrow:ease-out",
        hidden && "narrow:shadow-none",
      )}
    >
      <div
        role="button" tabIndex={0} aria-label={snap === "full" ? "Make the settings smaller" : "Make the settings larger"}
        className="grid h-6 shrink-0 cursor-grab touch-none place-items-center wide:hidden"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { y: e.clientY, from: heights[snap], at: heights[snap], time: performance.now(), speed: 0 };
          setDragging(true);
        }}
        onPointerMove={move} onPointerUp={end} onPointerCancel={end}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") set({ sheet: snap === "full" ? "half" : "full" });
          else if (e.key === "Escape") set({ sheet: "closed" });
          else return;
          e.preventDefault();
          e.stopPropagation();
        }}
      >
        <span className="h-1 w-9 rounded-full bg-faint/60" />
      </div>
      <div ref={scroller} id="panel" role="tabpanel" aria-label={label} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {children}
      </div>
    </div>
  );
}

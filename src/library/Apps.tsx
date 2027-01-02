import { useId, useState } from "react";
import { cn } from "@/ui/cn";

/** Where each app keeps its export, in the app's own words. */
export const APPS: { name: string; where: string; steps: string[]; note?: string }[] = [
  { name: "Strava", where: "On the website", steps: ["Open your activity", "Click the three dots", "Choose Export GPX"], note: "The zipped files from a bulk export work too." },
  { name: "Garmin", where: "On Garmin Connect for the web", steps: ["Open your activity", "Click the gear icon", "Choose Export to GPX"], note: "Export File gives you a FIT file, which also works." },
  { name: "Komoot", where: "In the app or on the website", steps: ["Open a completed activity from your profile", "Choose the download option"], note: "The region your route starts in needs to be unlocked." },
  { name: "AllTrails", where: "On the website", steps: ["Open an activity you recorded", "Download the route", "Pick GPX"] },
  { name: "COROS", where: "In the app", steps: ["Open your activity", "Tap the three dots at the top", "Choose Export, then GPX or FIT"] },
  { name: "Suunto", where: "In the app", steps: ["Open your workout", "Tap the three dots at the top", "Pick GPX or FIT"] },
  { name: "Polar", where: "On Polar Flow for the web", steps: ["Open the session from your diary", "Open the Export menu", "Choose GPX"] },
];

/** "Where do I get the file?", answered for the app someone already uses. */
export function Apps() {
  const [open, setOpen] = useState(0), id = useId();
  const app = APPS[open];
  return (
    <section>
      <h2 className="max-w-[20ch] text-[clamp(1.9rem,3.6vw,3rem)] leading-[1.06] tracking-[-0.03em] text-balance">Works with GPX files from your favourite fitness apps</h2>
      <div role="tablist" aria-label="Your app" className="fade-x -mx-5 mt-7 flex gap-2 overflow-x-auto px-5 py-1 sm:mx-0 sm:flex-wrap sm:px-0 sm:[mask-image:none]">
        {APPS.map((a, i) => (
          <button
            key={a.name} id={`${id}-${i}`} type="button" role="tab" aria-selected={i === open} aria-controls={`${id}-steps`} tabIndex={i === open ? 0 : -1}
            onClick={(e) => {
              setOpen(i);
              const row = e.currentTarget.parentElement!;
              row.scrollTo({ left: e.currentTarget.offsetLeft - row.offsetLeft - 40, behavior: "smooth" });
            }}
            onKeyDown={(e) => {
              const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
              if (!d) return;
              const next = (i + d + APPS.length) % APPS.length;
              setOpen(next);
              document.getElementById(`${id}-${next}`)?.focus();
            }}
            className={cn("h-11 shrink-0 rounded-full border border-line px-5 text-[15px] text-soft transition-colors hover:border-faint hover:text-ink", i === open && "border-ink bg-ink text-black hover:border-ink hover:text-black")}
          >
            {a.name}
          </button>
        ))}
      </div>
      <div key={open} id={`${id}-steps`} role="tabpanel" aria-labelledby={`${id}-${open}`} className="enter mt-8 min-h-44 sm:min-h-32">
        <p className="text-[14px] text-faint">{app.where}</p>
        <ol className="mt-3 flex flex-col gap-x-10 gap-y-3 sm:flex-row">
          {app.steps.map((s, i) => (
            <li key={s} className="flex items-baseline gap-3 text-[17px]"><span className="text-[14px] text-brand tabular-nums">{i + 1}</span>{s}</li>
          ))}
        </ol>
        {app.note && <p className="mt-4 text-[14px] text-soft">{app.note}</p>}
      </div>
      <p className="mt-6 text-[13px] text-faint">Using something else? Any GPX, TCX, FIT, KML or GeoJSON file will do.</p>
    </section>
  );
}

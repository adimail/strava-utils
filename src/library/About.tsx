import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { EXPORTS } from "@/editor/exports";
import { Header } from "./Library";

const Block = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="border-t border-line py-10 md:grid md:grid-cols-[220px_1fr] md:gap-10">
    <h2 className="mb-4 text-xl font-semibold tracking-tight">{title}</h2>
    <div className="max-w-[66ch] space-y-4 text-[15px] text-soft">{children}</div>
  </section>
);

export function About() {
  return (
    <>
      <Header />
      <main className="mx-auto w-full max-w-[1120px] px-5 pb-20">
        <h1 className="max-w-[18ch] py-12 text-[clamp(2rem,4.5vw,3.2rem)] leading-[1.06] font-bold tracking-[-0.03em]">From a GPS file to something you can hold</h1>
        <Block title="Get your file">
          <p><strong className="font-semibold text-ink">Strava:</strong> open an activity on the website, choose the three-dot menu, then Export GPX. Files from a bulk export work too, including the zipped .fit.gz ones.</p>
          <p><strong className="font-semibold text-ink">Garmin Connect:</strong> open an activity, choose the gear icon, then Export File.</p>
          <p><strong className="font-semibold text-ink">Komoot, AllTrails, Google Earth:</strong> export as GPX or KML.</p>
        </Block>
        <Block title="Print it">
          <p>Pick <strong className="font-semibold text-ink">3MF</strong> if you have a multi-colour printer. The terrain, route, water and text arrive as separate coloured parts of one model. Pick <strong className="font-semibold text-ink">STL</strong> for a single colour.</p>
          <p>Sizes are real millimetres, so the model arrives in your slicer at the size you chose. It sits flat and needs no supports. A 0.4 mm nozzle handles the default route width well; go wider for models under 80 mm.</p>
        </Block>
        <Block title="Every format">
          <dl className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
            {EXPORTS.map((g) => (
              <div key={g.name}><dt className="font-semibold text-ink">{g.name}</dt><dd>{g.items.map((i) => `${i.name} (${i.ext})`).join(", ")}</dd></div>
            ))}
          </dl>
        </Block>
        <Block title="Privacy">
          <p>Your activity is read, modelled and exported inside this browser. It is never uploaded. To draw the landscape, the app downloads elevation and map tiles covering the area, so those servers can see which region you are looking at.</p>
        </Block>
        <Block title="Credits">
          <p>Map data © <a className="underline hover:text-ink" href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>, served by <a className="underline hover:text-ink" href="https://openfreemap.org">OpenFreeMap</a> using the <a className="underline hover:text-ink" href="https://openmaptiles.org">OpenMapTiles</a> schema. Elevation from <a className="underline hover:text-ink" href="https://registry.opendata.aws/terrain-tiles/">Terrain Tiles on AWS</a>, built by Mapzen from <a className="underline hover:text-ink" href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md">open sources</a> including SRTM and national surveys.</p>
        </Block>
        <Link to="/" className="mt-2 inline-flex h-11 items-center rounded-lg bg-brand px-5 font-medium text-black hover:bg-brand-strong">Make a model</Link>
      </main>
    </>
  );
}

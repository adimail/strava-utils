import { createFileRoute } from "@tanstack/react-router";
import { AppLogo } from "@/components/logos";
import {
  Server,
  Database,
  Mountain,
  Map,
  Cpu,
  Layers,
  Box,
  Sliders,
  Download,
  Upload,
} from "lucide-react";
import React from "react";

export const Route = createFileRoute("/(topographer)/about")({
  component: AboutPage,
});

const Step = ({
  number,
  title,
  description,
}: {
  number: string;
  title: string;
  description: string;
}) => (
  <div className="flex gap-5">
    <div className="flex-shrink-0 w-10 h-10 rounded-full bg-brand/10 border border-brand/30 flex items-center justify-center text-brand font-mono font-bold text-sm">
      {number}
    </div>
    <div>
      <h3 className="text-white font-bold text-base mb-1">{title}</h3>
      <p className="text-text-secondary text-sm leading-relaxed">
        {description}
      </p>
    </div>
  </div>
);

const ControlCard = ({
  icon,
  title,
  description,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
}) => (
  <div className="p-5 rounded-xl bg-white/5 border border-white/10 flex gap-4 items-start">
    <div className="text-brand mt-0.5 flex-shrink-0">{icon}</div>
    <div>
      <h4 className="text-white font-semibold text-sm mb-1">{title}</h4>
      <p className="text-text-secondary text-xs leading-relaxed">
        {description}
      </p>
    </div>
  </div>
);

const ServiceCard = ({
  icon,
  title,
  description,
  tech,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  tech: string;
}) => (
  <div className="p-5 rounded-xl bg-surface border border-white/10 flex flex-col">
    <div className="flex items-center gap-3 mb-3">
      <div className="text-brand">{icon}</div>
      <h3 className="text-white font-bold text-sm m-0">{title}</h3>
    </div>
    <p className="text-xs text-text-secondary flex-1 leading-relaxed">
      {description}
    </p>
    <p className="text-[10px] text-text-dim font-mono mt-4 pt-4 border-t border-white/5">
      {tech}
    </p>
  </div>
);

function AboutPage() {
  return (
    <main className="px-6 pt-20 pb-24 relative z-10 overflow-y-auto w-full">
      <div className="max-w-4xl mx-auto">
        <div className="space-y-20">
          {/* Hero */}
          <div className="text-center">
            <div className="inline-flex items-center gap-4 mb-8">
              <div className="p-4 bg-white/5 rounded-2xl border border-white/10">
                <AppLogo className="w-12 h-12" />
              </div>
              <div className="text-left">
                <h1 className="text-4xl font-bold tracking-tight text-white">
                  Topographer
                </h1>
                <p className="text-brand font-mono text-sm mt-1">
                  v0.2.0 — GPX to 3D Model Converter
                </p>
              </div>
            </div>

            <p className="text-lg leading-relaxed text-text-secondary max-w-2xl mx-auto">
              Turn your GPS tracks into real, physical 3D models. Upload a GPX
              file from Strava, Garmin, or any GPS device — and Topographer
              generates a{" "}
              <span className="text-white font-semibold">
                .OBJ or .STL file
              </span>{" "}
              you can open in any 3D software or send straight to a 3D printer.
            </p>
          </div>

          {/* What it does */}
          <section>
            <h2 className="text-2xl font-bold text-white mb-2">
              What does it do?
            </h2>
            <p className="text-text-secondary text-sm mb-8 leading-relaxed">
              It's simple. You give Topographer a GPX file — your hike, your
              bike ride, your marathon route — and it builds a 3D terrain model
              of that journey. The model captures the actual landscape: every
              hill, valley, and elevation change along your route. You can then
              download it as a 3D file and print it, render it, or use it
              however you like.
            </p>

            <div className="space-y-6">
              <Step
                number="01"
                title="Upload your GPX file"
                description="Export a GPX file from Strava, Garmin Connect, Komoot, AllTrails, or any GPS app. Drop it into Topographer."
              />
              <Step
                number="02"
                title="We build the terrain"
                description="Topographer fetches real elevation data and map features for your route, then generates a 3D mesh of the landscape around it."
              />
              <Step
                number="03"
                title="Customise the model to your liking"
                description="Adjust elevation scale, model thickness, smoothing, and what features to include. Preview everything live in your browser."
              />
              <Step
                number="04"
                title="Download your 3D file"
                description="Export as .STL for 3D printing, or .OBJ for use in Blender, Cinema 4D, or any 3D software. Ready to print or render."
              />
            </div>
          </section>

          {/* Customisation */}
          <section>
            <h2 className="text-2xl font-bold text-white mb-2">
              You're in control
            </h2>
            <p className="text-text-secondary text-sm mb-8 leading-relaxed">
              The default settings give you a great result, but you can
              fine-tune every aspect of the 3D model before you download it.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <ControlCard
                icon={<Sliders size={18} />}
                title="Elevation Scale"
                description="Exaggerate or flatten the terrain height. Perfect for routes with subtle elevation changes that would otherwise look flat in a print."
              />
              <ControlCard
                icon={<Box size={18} />}
                title="Model Thickness & Base"
                description="Set how thick the base of the model should be so it sits flat and sturdy on a desk or shelf."
              />
              <ControlCard
                icon={<Mountain size={18} />}
                title="Terrain Smoothing"
                description="Control how much the terrain is smoothed. High smoothing gives a cleaner artistic look; low smoothing keeps every raw data point."
              />
              <ControlCard
                icon={<Map size={18} />}
                title="Map Features"
                description="Choose what appears on your model — roads, rivers, buildings, land use. Toggle layers on or off to suit your style."
              />
              <ControlCard
                icon={<Upload size={18} />}
                title="Route Inlay"
                description="Emboss or raise your GPS track directly into the terrain surface so your actual route is visible on the printed model."
              />
              <ControlCard
                icon={<Download size={18} />}
                title="Export Format"
                description="Choose between .STL (for 3D printing) or .OBJ (for 3D software). Both are widely supported across all major tools."
              />
            </div>
          </section>

          {/* Divider */}
          <div className="border-t border-white/10" />

          {/* Tech Stack — for developers */}
          <section>
            <h2 className="text-2xl font-bold text-white mb-2">
              Under the hood
            </h2>
            <p className="text-text-secondary text-sm mb-8 leading-relaxed">
              Topographer is a full geospatial pipeline. Here's what powers it.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-12">
              <ServiceCard
                icon={<Cpu size={18} />}
                title="Geometry Backend"
                description="A custom Go service that ingests GPX files, calculates route statistics, coordinates data fetching, and performs all 3D projections and mesh generation."
                tech="Go · Gin Framework"
              />
              <ServiceCard
                icon={<Mountain size={18} />}
                title="Elevation Service"
                description="Reads raw Digital Elevation Model (DEM) files — SRTM .hgt and .tif — and serves real elevation values for any coordinate on your route."
                tech="OpenTopoData · Python · Flask"
              />
              <ServiceCard
                icon={<Map size={18} />}
                title="Vector Tile Server"
                description="Queries the PostGIS database and serves lightweight vector tiles containing roads, water bodies, buildings, and land use for the model."
                tech="Tegola"
              />
              <ServiceCard
                icon={<Database size={18} />}
                title="Geospatial Database"
                description="Stores the full OpenStreetMap dataset with spatial indexing for fast coordinate-based queries. The source of all map feature data."
                tech="PostgreSQL · PostGIS"
              />
              <ServiceCard
                icon={<Server size={18} />}
                title="Cache & Task Queue"
                description="Caches processed terrain grids and map features to keep load times fast. Also manages a background queue for processing uploaded GPX files."
                tech="Redis"
              />
              <ServiceCard
                icon={<Layers size={18} />}
                title="3D Frontend"
                description="All backend data is assembled here. The terrain, route, and map features are rendered live in your browser — what you see is exactly what you export."
                tech="React · Three.js · React Three Fiber"
              />
            </div>

            {/* Full stack breakdown */}
            <div className="rounded-2xl bg-surface border border-white/10 p-6">
              <h3 className="text-white font-bold mb-6 text-sm uppercase tracking-widest text-text-dim">
                Full Stack
              </h3>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
                {[
                  {
                    title: "Frontend",
                    items: [
                      "React 18 & TypeScript",
                      "Three.js & React Three Fiber",
                      "TanStack Router",
                      "Zustand",
                      "TailwindCSS",
                      "Rsbuild",
                    ],
                  },
                  {
                    title: "Backend",
                    items: [
                      "Go (Golang)",
                      "Gin Web Framework",
                      "OpenTopoData",
                      "Tegola Tile Server",
                      "PostgreSQL + PostGIS",
                      "Redis",
                    ],
                  },
                  {
                    title: "Data",
                    items: [
                      "GPX / GPS Exchange",
                      "OpenStreetMap",
                      "SRTM Elevation Data",
                      "Mapbox Vector Tiles",
                    ],
                  },
                  {
                    title: "Infrastructure",
                    items: [
                      "Docker & Compose",
                      "Nginx",
                      "Bun (JS Runtime)",
                      "Makefile",
                    ],
                  },
                ].map(({ title, items }) => (
                  <div key={title}>
                    <h4 className="text-brand font-mono text-xs uppercase tracking-widest mb-3">
                      {title}
                    </h4>
                    <ul className="space-y-1.5">
                      {items.map((item) => (
                        <li
                          key={item}
                          className="text-text-secondary text-xs font-mono"
                        >
                          {item}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}

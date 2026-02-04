import { MainLayout } from "@/components/layouts";
import { Scene } from "@/components/Canvas3D/Scene";
import { ControlPanel } from "@/components/Controls/ControlPanel";
import { createFileRoute } from "@tanstack/react-router";
import { useRef, useLayoutEffect } from "react";
import gsap from "gsap";

export const Route = createFileRoute("/_app/")({
  component: TerrainEditor,
});

function TerrainEditor() {
  const containerRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    gsap.fromTo(
      containerRef.current,
      { opacity: 0, y: 10 },
      { opacity: 1, y: 0, duration: 0.6, ease: "power2.out" }
    );
  }, []);

  return (
    <MainLayout>
      <div ref={containerRef} className="max-w-[1600px] mx-auto h-[85vh] flex flex-col lg:flex-row gap-6 p-1">

        {/* 3D Viewport */}
        <div className="flex-1 rounded-[20px] overflow-hidden border border-white/10 bg-black/40 relative shadow-2xl">
          <div className="absolute top-4 left-4 z-10 pointer-events-none">
            <h1 className="text-xl font-bold text-white/80 tracking-tight">
              Terrain<span className="text-brand">Gen</span>
            </h1>
            <p className="text-xs text-white/40 font-mono">
              R3F / THREE-CSG / GEOSPATIAL
            </p>
          </div>
          <Scene />
        </div>

        {/* Sidebar Controls */}
        <div className="w-full lg:w-80 flex-shrink-0">
          <ControlPanel />
        </div>
      </div>
    </MainLayout>
  );
}
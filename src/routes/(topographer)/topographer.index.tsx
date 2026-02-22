import { createFileRoute } from "@tanstack/react-router";
import { useTopographerStore } from "@/store/useTopographerStore";
import { useEffect } from "react";

export const Route = createFileRoute("/(topographer)/topographer/")({
  component: TopographerIndexPage,
});

function TopographerIndexPage() {
  const reset = useTopographerStore((s) => s.reset);

  useEffect(() => {
    reset();
  }, [reset]);

  return (
    <div className="w-full h-full flex flex-col items-center justify-center relative">
      <div className="absolute inset-0 opacity-20 pointer-events-none">
        <div
          className="w-full h-full"
          style={{
            backgroundImage: "radial-gradient(#333 1px, transparent 0)",
            backgroundSize: "40px 40px",
          }}
        />
      </div>
      <div className="relative z-10 text-center space-y-4 max-w-sm px-6">
        <div className="w-12 h-12 bg-brand/10 border border-brand/20 rounded-xl flex items-center justify-center mx-auto mb-6">
          <div className="w-2 h-2 bg-brand rounded-full animate-ping" />
        </div>
        <h2 className="text-white font-bold text-lg">No Active Exploration</h2>
        <p className="text-text-secondary text-xs leading-relaxed">
          Upload a GPX file or select a recent track from the sidebar to begin
          generating your 3D landscape.
        </p>
      </div>
    </div>
  );
}

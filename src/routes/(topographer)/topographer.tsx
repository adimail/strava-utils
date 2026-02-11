import { createFileRoute } from "@tanstack/react-router";
import { TopographerScene } from "@/topographer/canvas/Scene";
import { TopographerControlPanel } from "@/topographer/dom/ControlPanel";
import { ElevationProfile } from "@/topographer/dom/ElevationProfile";
import { InfoDrawer } from "@/topographer/dom/InfoDrawer";
import { useTopographerStore } from "@/store/useTopographerStore";
import { Info } from "lucide-react";

export const Route = createFileRoute("/(topographer)/topographer")({
  component: TopographerPage,
});

function TopographerPage() {
  const { trackId, setDrawerOpen } = useTopographerStore();

  return (
    <div className="w-full h-full relative bg-black">
      <TopographerControlPanel />

      {trackId && (
        <>
          <ElevationProfile />
          <InfoDrawer />
          <button
            onClick={() => setDrawerOpen(true)}
            className="fixed top-20 right-6 z-50 p-3 bg-black/80 backdrop-blur-md border border-white/10 rounded-xl text-white/60 hover:text-brand transition-all hover:scale-105 active:scale-95 shadow-2xl"
          >
            <Info size={20} />
          </button>
        </>
      )}

      <TopographerScene />
    </div>
  );
}

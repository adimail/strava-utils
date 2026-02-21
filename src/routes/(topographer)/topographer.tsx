import { createFileRoute } from "@tanstack/react-router";
import { TopographerScene } from "@/topographer/canvas/Scene";
import { TopographerControlPanel } from "@/topographer/dom/ControlPanel";
import { ElevationProfile } from "@/topographer/dom/ElevationProfile";
import { InfoDrawer } from "@/topographer/dom/InfoDrawer";
import { useTopographerStore } from "@/store/useTopographerStore";

export const Route = createFileRoute("/(topographer)/topographer")({
  component: TopographerPage,
});

function TopographerPage() {
  const { trackId } = useTopographerStore();

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <div className="flex-1 flex overflow-hidden">
        <TopographerControlPanel />

        <div className="flex-1 relative bg-black border-r border-border">
          <TopographerScene />
          {trackId && (
            <div className="absolute top-4 left-4 pointer-events-none opacity-40">
              <div className="text-[10px] text-brand uppercase font-bold tracking-[0.2em]">
                User Perspective
              </div>
              <div className="text-[10px] text-white/50">
                (1) Scene Collection
              </div>
            </div>
          )}
        </div>

        {trackId && <InfoDrawer />}
      </div>
      {trackId && <ElevationProfile />}
    </div>
  );
}

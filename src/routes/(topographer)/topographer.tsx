import { Outlet, createFileRoute } from "@tanstack/react-router";
import { TopographerControlPanel } from "@/topographer/dom/ControlPanel";
import { ElevationProfile } from "@/topographer/dom/ElevationProfile";
import { InfoDrawer } from "@/topographer/dom/InfoDrawer";
import { useTopographerStore } from "@/store/useTopographerStore";

export const Route = createFileRoute("/(topographer)/topographer")({
  component: TopographerLayout,
});

function TopographerLayout() {
  const { trackId } = useTopographerStore();

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <div className="flex-1 flex overflow-hidden">
        <TopographerControlPanel />

        <div className="flex-1 relative bg-black border-r border-border">
          <Outlet />
        </div>

        {trackId && <InfoDrawer />}
      </div>
      {trackId && <ElevationProfile />}
    </div>
  );
}

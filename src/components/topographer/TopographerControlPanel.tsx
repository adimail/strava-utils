import { UploadSection } from "./UploadSection";
import { TerrainSection } from "./TerrainSection";
import { RouteSection } from "./RouteSection";
import { MapSection } from "./MapSection";
import { TrackListSection } from "./TrackListSection";
import { useTopographerStore } from "@/features/topographer/store/useTopographerStore";

export function TopographerControlPanel() {
  const trackId = useTopographerStore((s) => s.trackId);

  return (
    <div className="absolute left-6 top-20 w-96 bg-black/80 backdrop-blur-xl border border-white/10 rounded-2xl p-6 space-y-8 z-50 text-white">
      <UploadSection />
      <TrackListSection />

      {trackId && (
        <>
          <TerrainSection />
          <RouteSection />
          <MapSection />
        </>
      )}
    </div>
  );
}

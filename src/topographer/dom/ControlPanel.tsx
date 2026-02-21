import { UploadSection } from "./UploadSection";
import { TrackListSection } from "./TrackListSection";
import { MapSection } from "./MapSection";
import { TerrainSection } from "./TerrainSection";
import { RouteSection } from "./RouteSection";
import { ExportSTLButton } from "./ExportSTLButton";
import { useTopographerStore } from "@/store/useTopographerStore";
import { Slider } from "@/components/ui";
import { Trash2 } from "lucide-react";

export function TopographerControlPanel() {
  const { trackId, settings, metadata, loadingPhase, updateSetting, reset } =
    useTopographerStore();

  return (
    <div className="absolute left-6 top-20 w-96 bg-black/80 backdrop-blur-xl border border-white/10 rounded-2xl p-6 space-y-8 z-50 text-white max-h-[calc(100vh-120px)] overflow-y-auto">
      {!trackId ? (
        <>
          <UploadSection />
          <TrackListSection />
        </>
      ) : (
        <div className="space-y-6">
          <div className="flex justify-between items-center">
            <h2 className="text-sm font-bold truncate pr-4">
              {metadata?.name}
            </h2>
            <button
              onClick={reset}
              className="text-red-400 hover:text-red-300 transition-colors"
            >
              <Trash2 size={18} />
            </button>
          </div>

          <div className="space-y-4 border-t border-white/5 pt-6">
            <Slider
              label="Base Thickness"
              value={settings.exaggeration}
              min={10}
              max={500}
              step={5}
              onChange={(v) => updateSetting("exaggeration", v)}
            />
            <Slider
              label="Vertical Scale"
              value={settings.verticalExaggeration}
              min={0.1}
              max={5}
              step={0.1}
              onChange={(v) => updateSetting("verticalExaggeration", v)}
            />
            <Slider
              label="Route Height"
              value={settings.routeHeight}
              min={1}
              max={100}
              step={1}
              onChange={(v) => updateSetting("routeHeight", v)}
            />
            <Slider
              label="Route Width"
              value={settings.routeWidth}
              min={1}
              max={50}
              step={1}
              onChange={(v) => updateSetting("routeWidth", v)}
            />
            <Slider
              label="Building Height"
              value={settings.buildingsHeight}
              min={0}
              max={100}
              step={1}
              onChange={(v) => updateSetting("buildingsHeight", v)}
            />
            <Slider
              label="Water Height"
              value={settings.waterHeight}
              min={0}
              max={10}
              step={0.5}
              onChange={(v) => updateSetting("waterHeight", v)}
            />

            <div className="space-y-2">
              <label className="text-[10px] uppercase text-white/40 font-bold">
                Grid Resolution
              </label>
              <div className="grid grid-cols-4 gap-2">
                {[64, 128, 256, 512].map((res) => (
                  <button
                    key={res}
                    onClick={() => updateSetting("resolution", res)}
                    className={`py-2 text-[10px] font-mono rounded border transition-all ${
                      settings.resolution === res
                        ? "bg-brand text-black border-brand"
                        : "bg-white/5 text-white/60 border-white/10"
                    }`}
                  >
                    {res}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-white/5 space-y-2">
            <TerrainSection />
            <RouteSection />
            <MapSection />
          </div>

          <div className="pt-2 border-t border-white/5">
            <ExportSTLButton />
          </div>

          <div className="text-[10px] font-mono text-white/20 uppercase text-center pt-4">
            Phase: {loadingPhase}
          </div>
        </div>
      )}
    </div>
  );
}

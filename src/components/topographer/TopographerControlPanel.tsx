import { UploadSection } from "./UploadSection";
import { TrackListSection } from "./TrackListSection";
import { MapSection } from "./MapSection";
import { useTopographerStore } from "@/features/topographer/store/useTopographerStore";
import {
  useProgressiveTerrainChunks,
  useRoutePath,
} from "@/hooks/useGeometryBackend";
import { useEffect } from "react";

export function TopographerControlPanel() {
  const {
    trackId,
    settings,
    metadata,
    updateSetting,
    initializeElevationData,
    updateElevationChunk,
    setRoutePath,
  } = useTopographerStore();

  // Progressive Terrain Loading
  const { progress, isLoading: isTerrainLoading } = useProgressiveTerrainChunks(
    trackId,
    settings.resolution,
    {
      enabled: !!trackId,
      onInitialize: (size) =>
        initializeElevationData(size, metadata?.stats.minEle || 0),
      onChunkLoad: (chunk) =>
        updateElevationChunk(chunk.gridIndices, chunk.elevations),
    },
  );

  // Fetch Route Path
  const { data: routeData, isLoading: isRouteLoading } = useRoutePath(trackId);

  useEffect(() => {
    if (routeData) {
      setRoutePath(routeData.path);
    }
  }, [routeData, setRoutePath]);

  return (
    <div className="absolute left-6 top-20 w-96 bg-black/80 backdrop-blur-xl border border-white/10 rounded-2xl p-6 space-y-8 z-50 text-white max-h-[calc(100vh-120px)] overflow-y-auto">
      <UploadSection />
      <TrackListSection />

      {trackId && (
        <>
          <div className="space-y-6 border-t border-white/5 pt-6">
            <h3 className="text-xs font-bold text-white/40 uppercase tracking-widest">
              Mesh Settings
            </h3>

            <div className="space-y-3">
              <div className="flex justify-between">
                <label className="text-xs text-white/70">Base Thickness</label>
                <span className="text-xs font-mono text-brand">
                  {settings.exaggeration}m
                </span>
              </div>
              <input
                type="range"
                min="10"
                max="500"
                step="5"
                value={settings.exaggeration}
                onChange={(e) =>
                  updateSetting("exaggeration", parseFloat(e.target.value))
                }
                className="w-full accent-brand h-1 bg-white/10 rounded-lg appearance-none cursor-pointer"
              />
            </div>

            <div className="space-y-3">
              <div className="flex justify-between">
                <label className="text-xs text-white/70">
                  Vertical Exaggeration
                </label>
                <span className="text-xs font-mono text-brand">
                  {settings.verticalExaggeration.toFixed(1)}x
                </span>
              </div>
              <input
                type="range"
                min="0.1"
                max="5"
                step="0.1"
                value={settings.verticalExaggeration}
                onChange={(e) =>
                  updateSetting(
                    "verticalExaggeration",
                    parseFloat(e.target.value),
                  )
                }
                className="w-full accent-brand h-1 bg-white/10 rounded-lg appearance-none cursor-pointer"
              />
            </div>

            <div className="space-y-3">
              <div className="flex justify-between">
                <label className="text-xs text-white/70">Route Height</label>
                <span className="text-xs font-mono text-brand">
                  {settings.routeHeight}m
                </span>
              </div>
              <input
                type="range"
                min="1"
                max="100"
                step="1"
                value={settings.routeHeight}
                onChange={(e) =>
                  updateSetting("routeHeight", parseFloat(e.target.value))
                }
                className="w-full accent-brand h-1 bg-white/10 rounded-lg appearance-none cursor-pointer"
              />
            </div>

            <div className="space-y-3">
              <div className="flex justify-between">
                <label className="text-xs text-white/70">Route Width</label>
                <span className="text-xs font-mono text-brand">
                  {settings.routeWidth}m
                </span>
              </div>
              <input
                type="range"
                min="1"
                max="50"
                step="1"
                value={settings.routeWidth}
                onChange={(e) =>
                  updateSetting("routeWidth", parseFloat(e.target.value))
                }
                className="w-full accent-brand h-1 bg-white/10 rounded-lg appearance-none cursor-pointer"
              />
            </div>

            <div className="space-y-2">
              <label className="text-xs text-white/70">Grid Resolution</label>
              <div className="grid grid-cols-2 gap-2">
                {[64, 128, 256, 512].map((res) => (
                  <button
                    key={res}
                    onClick={() => updateSetting("resolution", res)}
                    disabled={isTerrainLoading}
                    className={`py-2 text-xs font-mono rounded-lg border transition-all duration-200 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed ${
                      settings.resolution === res
                        ? "bg-brand text-black border-brand font-bold"
                        : "bg-white/5 text-white/70 border-white/10 hover:border-white/20"
                    }`}
                  >
                    {res}
                  </button>
                ))}
              </div>
            </div>

            <div className="text-xs text-white/40 pt-2 space-y-1">
              {isTerrainLoading ? (
                <div className="flex justify-between">
                  <span>Loading Terrain...</span>
                  <span className="font-mono text-brand">{progress}%</span>
                </div>
              ) : (
                <div className="text-green-400">Terrain Ready</div>
              )}

              {isRouteLoading ? (
                <div>Loading Route...</div>
              ) : (
                <div className="text-green-400">Route Ready</div>
              )}
            </div>
          </div>

          <div className="border-t border-white/5 pt-6">
            <MapSection />
          </div>
        </>
      )}
    </div>
  );
}

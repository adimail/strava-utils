import { UploadSection } from "./UploadSection";
import { TrackListSection } from "./TrackListSection";
import { MapSection } from "./MapSection";
import { TerrainSection } from "./TerrainSection";
import { RouteSection } from "./RouteSection";
import { LabelSection } from "./LabelSection";
import { ExportSTLButton } from "./ExportSTLButton";
import { useTopographerStore } from "@/store/useTopographerStore";
import { Trash2, Settings2 } from "lucide-react";

export interface ControlSliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
}

export function TopographerControlPanel() {
  const { trackId, settings, metadata, updateSetting, reset } =
    useTopographerStore();

  return (
    <aside className="w-72 bg-muted border-r border-border flex flex-col flex-shrink-0 z-40 overflow-hidden">
      <div className="h-6 bg-panel-header border-b border-border flex items-center px-2 gap-2 shrink-0">
        <Settings2 size={12} className="text-text-secondary" />
        <span className="font-bold text-[10px] uppercase tracking-wider text-text-secondary">
          Properties
        </span>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-4 custom-scrollbar">
        {!trackId ? (
          <>
            <UploadSection />
            <TrackListSection />
          </>
        ) : (
          <div className="space-y-4">
            <div className="bg-surface border border-border rounded overflow-hidden">
              <div className="h-6 bg-panel-header px-2 flex items-center justify-between">
                <span className="truncate font-bold text-text-primary pr-2">
                  {metadata?.name}
                </span>
                <button
                  onClick={reset}
                  className="text-text-dim hover:text-error transition-colors"
                >
                  <Trash2 size={12} />
                </button>
              </div>

              <div className="p-3 space-y-3">
                <ControlSlider
                  label="Thickness"
                  value={settings.exaggeration}
                  min={10}
                  max={500}
                  onChange={(v: number) => updateSetting("exaggeration", v)}
                />
                <ControlSlider
                  label="Vert Scale"
                  value={settings.verticalExaggeration}
                  min={0.1}
                  max={5}
                  step={0.1}
                  onChange={(v: number) =>
                    updateSetting("verticalExaggeration", v)
                  }
                />
                <ControlSlider
                  label="Route H"
                  value={settings.routeHeight}
                  min={1}
                  max={100}
                  onChange={(v: number) => updateSetting("routeHeight", v)}
                />
                <ControlSlider
                  label="Route W"
                  value={settings.routeWidth}
                  min={1}
                  max={50}
                  onChange={(v: number) => updateSetting("routeWidth", v)}
                />
                <ControlSlider
                  label="Building H"
                  value={settings.buildingsHeight}
                  min={0}
                  max={100}
                  onChange={(v: number) => updateSetting("buildingsHeight", v)}
                />
                <ControlSlider
                  label="Water H"
                  value={settings.waterHeight}
                  min={0}
                  max={10}
                  step={0.5}
                  onChange={(v: number) => updateSetting("waterHeight", v)}
                />

                <div className="pt-2">
                  <div className="text-[10px] text-text-dim uppercase mb-1 font-bold">
                    Grid Resolution
                  </div>
                  <div className="grid grid-cols-4 gap-1">
                    {[64, 128, 256, 512].map((res) => (
                      <button
                        key={res}
                        onClick={() => updateSetting("resolution", res)}
                        className={`h-6 text-[10px] rounded border transition-all ${
                          settings.resolution === res
                            ? "bg-brand text-black border-brand"
                            : "bg-muted text-text-secondary border-border hover:bg-surface"
                        }`}
                      >
                        {res}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <TerrainSection />
            <RouteSection />
            <MapSection />
            <LabelSection />

            <div className="pt-4">
              <ExportSTLButton />
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}

export function ControlSlider({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
}: ControlSliderProps) {
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-[10px] text-text-secondary px-0.5">
        <span>{label}</span>
        <span className="font-mono text-text-dim">{value}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
          onChange(parseFloat(e.target.value))
        }
        className="w-full"
      />
    </div>
  );
}

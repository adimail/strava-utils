import { useTopographerStore } from "@/store/useTopographerStore";
import { Info, Ruler, Mountain, Map as MapIcon, Gauge } from "lucide-react";

export function InfoDrawer() {
  const { metadata } = useTopographerStore();
  if (!metadata) return null;

  return (
    <div className="w-64 bg-muted border-l border-border flex flex-col shrink-0 z-40">
      <div className="h-6 bg-panel-header border-b border-border flex items-center px-2 gap-2">
        <Info size={12} className="text-text-secondary" />
        <span className="font-bold text-[10px] uppercase tracking-wider text-text-secondary">
          Active Data
        </span>
      </div>

      <div className="p-3 space-y-1">
        <DataRow
          label="Distance"
          value={`${metadata.stats.distanceKm.toFixed(2)} km`}
          icon={<Ruler size={10} />}
        />
        <DataRow
          label="Points"
          value={metadata.pointCount.toLocaleString()}
          icon={<MapIcon size={10} />}
        />
        <DataRow
          label="Pace"
          value={metadata.stats.avgPace}
          icon={<Gauge size={10} />}
        />
        <DataRow
          label="Max Alt"
          value={`${Math.round(metadata.stats.maxEle)}m`}
          icon={<Mountain size={10} />}
        />

        <div className="mt-4 pt-4 border-t border-border space-y-3">
          <div className="flex flex-col">
            <span className="text-[9px] text-text-dim uppercase font-bold">
              Total Elevation Gain
            </span>
            <span className="text-success text-sm font-bold">
              +{Math.round(metadata.stats.elevationGain)}m
            </span>
          </div>
          <div className="flex flex-col">
            <span className="text-[9px] text-text-dim uppercase font-bold">
              Total Elevation Loss
            </span>
            <span className="text-error text-sm font-bold">
              -{Math.round(metadata.stats.elevationLoss)}m
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

function DataRow({ label, value, icon }: any) {
  return (
    <div className="flex items-center justify-between h-7 px-2 bg-surface border border-border rounded-sm">
      <div className="flex items-center gap-2 text-text-dim uppercase font-bold text-[9px]">
        {icon}
        {label}
      </div>
      <div className="text-text-primary font-mono text-[10px]">{value}</div>
    </div>
  );
}

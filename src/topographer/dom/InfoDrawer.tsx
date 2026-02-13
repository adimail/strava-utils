import { useTopographerStore } from "@/store/useTopographerStore";
import {
  X,
  Ruler,
  Gauge,
  Map as MapIcon,
  TrendingUp,
  Mountain,
} from "lucide-react";
import { useEffect, useRef, ReactNode } from "react";
import gsap from "gsap";

export function InfoDrawer() {
  const { isDrawerOpen, setDrawerOpen, metadata } = useTopographerStore();
  const panelRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isDrawerOpen) {
      gsap.to(overlayRef.current, {
        opacity: 1,
        display: "block",
        duration: 0.3,
      });
      gsap.to(panelRef.current, { x: 0, duration: 0.4, ease: "power3.out" });
    } else {
      gsap.to(overlayRef.current, {
        opacity: 0,
        display: "none",
        duration: 0.3,
      });
      gsap.to(panelRef.current, {
        x: "100%",
        duration: 0.3,
        ease: "power3.in",
      });
    }
  }, [isDrawerOpen]);

  if (!metadata) return null;

  return (
    <>
      <div
        ref={overlayRef}
        onClick={() => setDrawerOpen(false)}
        className="fixed inset-0 bg-black/60 z-[60] backdrop-blur-sm hidden opacity-0"
      />
      <div
        ref={panelRef}
        className="fixed top-0 right-0 h-full w-full max-w-md bg-[#0a0a0a] border-l border-white/10 z-[70] shadow-2xl translate-x-full flex flex-col"
      >
        <div className="p-6 flex items-center justify-between border-b border-white/5">
          <div>
            <h2 className="text-xl font-bold text-white">{metadata.name}</h2>
            <p className="text-[10px] font-mono text-brand uppercase mt-1 tracking-widest">
              Geospatial Data
            </p>
          </div>
          <button
            onClick={() => setDrawerOpen(false)}
            className="p-2 hover:bg-white/10 rounded-xl transition-colors text-white/40 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          <div className="grid grid-cols-2 gap-3">
            <StatCard
              label="Distance"
              value={`${metadata.stats.distanceKm.toFixed(2)} km`}
              icon={<Ruler size={14} />}
            />
            <StatCard
              label="Total Points"
              value={metadata.pointCount.toLocaleString()}
              icon={<MapIcon size={14} />}
            />
            <StatCard
              label="Avg Pace"
              value={metadata.stats.avgPace}
              icon={<Gauge size={14} />}
            />
            <StatCard
              label="Peak Alt"
              value={`${Math.round(metadata.stats.maxEle)}m`}
              icon={<Mountain size={14} />}
            />
          </div>

          <div className="bg-white/5 rounded-2xl border border-white/5 p-4 space-y-4">
            <div className="flex items-center gap-2 text-white/40">
              <TrendingUp size={16} />
              <span className="text-xs font-bold uppercase tracking-wider">
                Elevation Profile
              </span>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-[10px] text-white/40 uppercase mb-1">
                  Total Gain
                </p>
                <p className="text-lg font-bold text-green-400">
                  +{Math.round(metadata.stats.elevationGain)}m
                </p>
              </div>
              <div>
                <p className="text-[10px] text-white/40 uppercase mb-1">
                  Total Loss
                </p>
                <p className="text-lg font-bold text-red-400">
                  -{Math.round(metadata.stats.elevationLoss)}m
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

interface StatCardProps {
  label: string;
  value: string | number;
  icon: ReactNode;
}

function StatCard({ label, value, icon }: StatCardProps) {
  return (
    <div className="p-4 rounded-2xl bg-white/5 border border-white/5">
      <div className="flex items-center gap-2 mb-1 text-white/40">
        {icon}
        <span className="text-[10px] font-bold uppercase tracking-wider">
          {label}
        </span>
      </div>
      <div className="text-lg font-bold text-white">{value}</div>
    </div>
  );
}

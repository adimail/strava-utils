import { useTopographerStore } from "@/store/useTopographerStore";
import { useRef, useMemo } from "react";
import { TrendingUp } from "lucide-react";

export function ElevationProfile() {
  const {
    routePath,
    elevationData,
    metadata,
    settings,
    hoveredPointIndex,
    setHoveredPointIndex,
  } = useTopographerStore();
  const containerRef = useRef<HTMLDivElement>(null);

  const chartData = useMemo(() => {
    if (!routePath || !elevationData || !metadata) return null;
    const { resolution } = settings;
    const { width, height } = metadata.dimensions;
    const minEle = metadata.stats.minEle;
    const maxEle = metadata.stats.maxEle;
    const range = maxEle - minEle || 1;

    const points = routePath.map((p) => {
      const gridX = ((p.x + width / 2) / width) * (resolution - 1);
      const gridY = ((height / 2 - p.y) / height) * (resolution - 1);
      const col = Math.max(0, Math.min(resolution - 1, Math.floor(gridX)));
      const row = Math.max(0, Math.min(resolution - 1, Math.floor(gridY)));
      const idx = row * resolution + col;
      return elevationData[idx] || minEle;
    });

    const w = 1000;
    const h = 100;
    const padding = 12; // Internal SVG padding to prevent clipping
    const usableH = h - padding * 2;

    const path = points
      .map((e, i) => {
        const x = (i / (points.length - 1)) * w;
        const y = h - padding - ((e - minEle) / range) * usableH;
        return `${i === 0 ? "M" : "L"} ${x} ${y}`;
      })
      .join(" ");

    return {
      path,
      area: `${path} L ${w} ${h - padding} L 0 ${h - padding} Z`,
      w,
      h,
    };
  }, [routePath, elevationData, metadata, settings.resolution]);

  if (!chartData) return null;

  return (
    <div className="h-32 bg-muted border-t border-border flex flex-col shrink-0">
      <div className="h-6 bg-panel-header border-b border-border flex items-center px-2 gap-2">
        <TrendingUp size={12} className="text-text-secondary" />
        <span className="font-bold text-[10px] uppercase tracking-wider text-text-secondary">
          Elevation Profile
        </span>
      </div>
      <div
        ref={containerRef}
        className="flex-1 relative cursor-crosshair overflow-hidden"
        onMouseMove={(e) => {
          const rect = containerRef.current?.getBoundingClientRect();
          if (rect && routePath) {
            const x = e.clientX - rect.left;
            const pct = Math.max(0, Math.min(1, x / rect.width));
            setHoveredPointIndex(Math.floor(pct * (routePath.length - 1)));
          }
        }}
        onMouseLeave={() => setHoveredPointIndex(null)}
      >
        <svg
          viewBox={`0 0 ${chartData.w} ${chartData.h}`}
          className="w-full h-full overflow-visible"
          preserveAspectRatio="none"
        >
          <path d={chartData.area} fill="rgba(245, 166, 35, 0.08)" />
          <path
            d={chartData.path}
            fill="none"
            stroke="var(--color-brand)"
            strokeWidth="2.5"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          {hoveredPointIndex !== null && (
            <line
              x1={(hoveredPointIndex / (routePath!.length - 1)) * chartData.w}
              y1="0"
              x2={(hoveredPointIndex / (routePath!.length - 1)) * chartData.w}
              y2={chartData.h}
              stroke="rgba(255,255,255,0.3)"
              strokeWidth="1"
              strokeDasharray="4 2"
            />
          )}
        </svg>
      </div>
    </div>
  );
}

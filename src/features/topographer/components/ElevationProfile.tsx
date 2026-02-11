import { useTopographerStore } from "../store/useTopographerStore";
import { useRef, useMemo, useState } from "react";
import { ChevronDown } from "lucide-react";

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
  const [isCollapsed, setIsCollapsed] = useState(false);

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
    const padding = 10;

    const pathData = points
      .map((ele, i) => {
        const x = (i / (points.length - 1)) * w;
        const y = h - padding - ((ele - minEle) / range) * (h - padding * 2);
        return `${i === 0 ? "M" : "L"} ${x} ${y}`;
      })
      .join(" ");

    const areaData = `${pathData} L ${w} ${h - padding} L 0 ${h - padding} Z`;
    return { pathData, areaData, w, h };
  }, [routePath, elevationData, metadata, settings.resolution]);

  if (!chartData) return null;

  if (isCollapsed) {
    return (
      <button
        onClick={() => setIsCollapsed(false)}
        className="fixed bottom-6 right-6 w-12 h-12 bg-black/80 backdrop-blur-md border border-white/10 rounded-full flex items-center justify-center hover:bg-brand/20 transition-colors z-50 shadow-2xl"
      >
        <ChevronDown className="w-6 h-6 text-brand rotate-180" />
      </button>
    );
  }

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!containerRef.current || !routePath) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const pct = Math.max(0, Math.min(1, x / rect.width));
    const index = Math.floor(pct * (routePath.length - 1));
    setHoveredPointIndex(index);
  };

  const highlightX =
    hoveredPointIndex !== null
      ? (hoveredPointIndex / (routePath.length - 1)) * chartData.w
      : null;

  return (
    <div className="fixed bottom-6 right-6 z-50">
      <div
        ref={containerRef}
        className="relative h-24 w-80 md:w-[32rem] bg-black/80 backdrop-blur-xl border border-white/10 rounded-2xl p-2 cursor-crosshair overflow-hidden shadow-2xl"
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setHoveredPointIndex(null)}
      >
        <svg
          viewBox={`0 0 ${chartData.w} ${chartData.h}`}
          className="w-full h-full overflow-visible"
          preserveAspectRatio="none"
        >
          <path d={chartData.areaData} className="fill-brand/10" />
          <path
            d={chartData.pathData}
            className="stroke-brand fill-none"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {highlightX !== null && (
            <line
              x1={highlightX}
              y1={0}
              x2={highlightX}
              y2={chartData.h}
              stroke="rgba(255,255,255,0.3)"
              strokeWidth="1"
            />
          )}
        </svg>
        <button
          onClick={() => setIsCollapsed(true)}
          className="absolute top-2 right-2 text-white/20 hover:text-white"
        >
          <ChevronDown className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

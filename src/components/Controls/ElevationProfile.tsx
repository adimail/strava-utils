import { useAppStore } from "@/store/useAppStore";
import { useRef, useMemo, useState } from "react";
import { ChevronDown } from "lucide-react";

export function ElevationProfile() {
  const track = useAppStore((s) => s.track);
  const hoveredPointIndex = useAppStore((s) => s.hoveredPointIndex);
  const setHoveredPointIndex = useAppStore((s) => s.setHoveredPointIndex);
  const containerRef = useRef<HTMLDivElement>(null);
  const [isCollapsed, setIsCollapsed] = useState(false);

  const chartData = useMemo(() => {
    if (!track || track.points.length === 0) return null;
    const points = track.points;
    const minEle = track.stats.minEle;
    const maxEle = track.stats.maxEle;
    const range = maxEle - minEle || 1;
    const width = 1000;
    const height = 100;
    const padding = 10;

    const pathData = points
      .map((p, i) => {
        const x = (i / (points.length - 1)) * width;
        const y =
          height -
          padding -
          ((p.ele - minEle) / range) * (height - padding * 2);
        return `${i === 0 ? "M" : "L"} ${x} ${y}`;
      })
      .join(" ");

    const areaData = `${pathData} L ${width} ${height - padding} L 0 ${height - padding} Z`;
    return { pathData, areaData, width, height };
  }, [track]);

  const toggleCollapse = () => {
    setIsCollapsed(!isCollapsed);
  };

  if (!track || !chartData) return null;

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const pct = Math.max(0, Math.min(1, x / rect.width));
    const index = Math.floor(pct * (track.points.length - 1));
    setHoveredPointIndex(index);
  };

  const highlightX =
    hoveredPointIndex !== null
      ? (hoveredPointIndex / (track.points.length - 1)) * chartData.width
      : null;

  const highlightY =
    hoveredPointIndex !== null
      ? chartData.height -
        10 -
        ((track.points[hoveredPointIndex].ele - track.stats.minEle) /
          (track.stats.maxEle - track.stats.minEle || 1)) *
          (chartData.height - 20)
      : 0;

  return (
    <div className="fixed bottom-24 right-6 z-40 flex items-center justify-end">
      {!isCollapsed && (
        <div
          ref={containerRef}
          className="relative h-24 w-80 md:w-[32rem] lg:w-[48rem] bg-black/60 backdrop-blur-xl border border-white/10 rounded-xl p-2 cursor-crosshair overflow-hidden"
          onMouseMove={handleMouseMove}
          onMouseLeave={() => setHoveredPointIndex(null)}
        >
          <svg
            viewBox={`0 0 ${chartData.width} ${chartData.height}`}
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
              <g>
                <line
                  x1={highlightX}
                  y1={0}
                  x2={highlightX}
                  y2={chartData.height}
                  stroke="rgba(255,255,255,0.5)"
                  strokeWidth="1"
                />
                <circle
                  cx={highlightX}
                  cy={highlightY}
                  r="4"
                  fill="white"
                  className="drop-shadow-[0_0_8px_rgba(255,255,255,1)]"
                />
              </g>
            )}
          </svg>
          <button
            onClick={(e) => {
              e.stopPropagation();
              toggleCollapse();
            }}
            className="absolute top-2 right-2 text-white/20 hover:text-white"
          >
            <ChevronDown className="w-4 h-4" />
          </button>
        </div>
      )}
      {isCollapsed && (
        <button
          onClick={toggleCollapse}
          className="w-12 h-12 bg-black/40 backdrop-blur-md border border-white/10 rounded-full flex items-center justify-center hover:bg-black/60 transition-colors cursor-pointer flex-shrink-0"
        >
          <ChevronDown className="w-6 h-6 text-brand rotate-180" />
        </button>
      )}
    </div>
  );
}


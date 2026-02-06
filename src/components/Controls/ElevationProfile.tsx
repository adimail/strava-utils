import { useAppStore } from "@/store/useAppStore";
import { useRef, useMemo } from "react";

export function ElevationProfile() {
    const track = useAppStore((s) => s.track);
    const setHoveredPointIndex = useAppStore((s) => s.setHoveredPointIndex);
    const containerRef = useRef<HTMLDivElement>(null);

    const chartData = useMemo(() => {
        if (!track || track.points.length === 0) return null;

        const points = track.points;
        const minEle = track.stats.minEle;
        const maxEle = track.stats.maxEle;
        const range = maxEle - minEle || 1;

        const width = 1000;
        const height = 100;

        const pathData = points.map((p, i) => {
            const x = (i / (points.length - 1)) * width;
            const y = height - ((p.ele - minEle) / range) * height;
            return `${i === 0 ? "M" : "L"} ${x} ${y}`;
        }).join(" ");

        const areaData = `${pathData} L ${width} ${height} L 0 ${height} Z`;

        return { pathData, areaData, width, height };
    }, [track]);

    if (!track || !chartData) return null;

    const handleMouseMove = (e: React.MouseEvent) => {
        if (!containerRef.current) return;
        const rect = containerRef.current.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const pct = Math.max(0, Math.min(1, x / rect.width));
        const index = Math.floor(pct * (track.points.length - 1));
        setHoveredPointIndex(index);
    };

    return (
        <div
            className="fixed bottom-24 left-1/2 -translate-x-1/2 w-full max-w-2xl px-6 z-40"
            onMouseLeave={() => setHoveredPointIndex(null)}
        >
            <div
                ref={containerRef}
                className="relative h-24 bg-black/40 backdrop-blur-md border border-white/10 rounded-xl p-2 cursor-crosshair overflow-hidden"
                onMouseMove={handleMouseMove}
            >
                <svg
                    viewBox={`0 0 ${chartData.width} ${chartData.height}`}
                    className="w-full h-full overflow-visible"
                    preserveAspectRatio="none"
                >
                    <path
                        d={chartData.areaData}
                        className="fill-brand/10"
                    />
                    <path
                        d={chartData.pathData}
                        className="stroke-brand fill-none"
                        strokeWidth="2"
                        strokeLinejoin="round"
                    />
                </svg>
            </div>
        </div>
    );
}
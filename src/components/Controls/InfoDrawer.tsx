import { useAppStore } from "@/store/useAppStore";
import { XIcon, MountainIcon, TimerIcon, MapIcon, RulerIcon, TrendingUpIcon, GaugeIcon, AlertCircleIcon } from "lucide-react";
import { useEffect, useRef } from "react";
import gsap from "gsap";

export function InfoDrawer() {
    const { isDrawerOpen, toggleDrawer, track, bbox } = useAppStore();
    const panelRef = useRef<HTMLDivElement>(null);
    const overlayRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (isDrawerOpen) {
            gsap.to(overlayRef.current, { opacity: 1, display: "block", duration: 0.3 });
            gsap.to(panelRef.current, { x: 0, duration: 0.4, ease: "power3.out" });
        } else {
            gsap.to(overlayRef.current, { opacity: 0, display: "none", duration: 0.3 });
            gsap.to(panelRef.current, { x: "100%", duration: 0.3, ease: "power3.in" });
        }
    }, [isDrawerOpen]);

    if (!track || !bbox) return null;

    const formatTime = (seconds: number) => {
        if (!track.stats.hasTimeData) return "N/A";
        const h = Math.floor(seconds / 3600);
        const m = Math.floor((seconds % 3600) / 60);
        const s = Math.floor(seconds % 60);
        return h > 0 ? `${h}h ${m}m` : `${m}m ${s}s`;
    };

    return (
        <>
            <div ref={overlayRef} onClick={() => toggleDrawer(false)} className="fixed inset-0 bg-black/60 z-[60] backdrop-blur-sm hidden opacity-0" />
            <div ref={panelRef} className="fixed top-0 right-0 h-full w-full max-w-md bg-[#0f0f0f] border-l border-white/10 z-[70] shadow-2xl translate-x-full flex flex-col">
                <div className="p-6 flex items-center justify-between border-b border-white/5">
                    <div>
                        <h2 className="text-xl font-bold text-white">{track.name}</h2>
                        <p className="text-[10px] font-mono text-brand uppercase mt-1 tracking-widest">Geospatial Analysis</p>
                    </div>
                    <button onClick={() => toggleDrawer(false)} className="p-2 hover:bg-white/10 rounded-xl transition-colors text-white/40 hover:text-white"><XIcon className="w-5 h-5" /></button>
                </div>

                <div className="flex-1 overflow-y-auto p-6 space-y-6">
                    {!track.stats.hasTimeData && (
                        <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/20 flex gap-3 items-center">
                            <AlertCircleIcon className="w-4 h-4 text-amber-500 shrink-0" />
                            <p className="text-[10px] text-amber-200/70 leading-tight">No timestamp data found in GPX. Time and pace metrics are unavailable.</p>
                        </div>
                    )}

                    <div className="grid grid-cols-2 gap-3">
                        <StatCard label="Distance" value={`${track.stats.distanceKm.toFixed(2)} km`} icon={<RulerIcon className="w-3.5 h-3.5" />} />
                        <StatCard label="Moving Time" value={formatTime(track.stats.movingTimeSec)} icon={<TimerIcon className="w-3.5 h-3.5" />} />
                        <StatCard label="Avg Pace" value={track.stats.hasTimeData ? `${track.stats.avgPace} /km` : "N/A"} icon={<GaugeIcon className="w-3.5 h-3.5" />} />
                        <StatCard label="Total Points" value={track.points.length.toLocaleString()} icon={<MapIcon className="w-3.5 h-3.5" />} />
                    </div>

                    <div className="bg-white/5 rounded-2xl border border-white/5 p-4 space-y-4">
                        <div className="flex items-center gap-2 text-white/40">
                            <TrendingUpIcon className="w-4 h-4" />
                            <span className="text-xs font-bold uppercase tracking-wider">Elevation Profile</span>
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <div><p className="text-[10px] text-white/40 uppercase mb-1">Total Gain</p><p className="text-lg font-bold text-green-400">+{Math.round(track.stats.elevationGain)}m</p></div>
                            <div><p className="text-[10px] text-white/40 uppercase mb-1">Total Loss</p><p className="text-lg font-bold text-red-400">-{Math.round(track.stats.elevationLoss)}m</p></div>
                        </div>
                    </div>

                    <div className="space-y-2">
                        <h3 className="text-[10px] font-bold text-white/20 uppercase tracking-[0.2em] mb-3">Altitudes</h3>
                        <DetailRow label="Peak Altitude" value={`${Math.round(track.stats.maxEle)}m`} />
                        <DetailRow label="Lowest Altitude" value={`${Math.round(track.stats.minEle)}m`} />
                        <DetailRow label="Start Time" value={track.stats.hasTimeData ? track.points[0]?.time?.toLocaleTimeString() || "N/A" : "N/A"} />
                        <DetailRow label="End Time" value={track.stats.hasTimeData ? track.points[track.points.length - 1]?.time?.toLocaleTimeString() || "N/A" : "N/A"} />
                    </div>
                </div>
            </div>
        </>
    );
}

function StatCard({ label, value, icon }: any) {
    return (
        <div className="p-4 rounded-2xl bg-white/5 border border-white/5">
            <div className="flex items-center gap-2 mb-1 text-white/40">{icon}<span className="text-[10px] font-bold uppercase tracking-wider">{label}</span></div>
            <div className="text-lg font-bold text-white">{value}</div>
        </div>
    );
}

function DetailRow({ label, value }: { label: string, value: string | number }) {
    return (
        <div className="flex justify-between items-center py-2 border-b border-white/5">
            <span className="text-xs text-white/40">{label}</span>
            <span className="text-xs font-mono text-white/80">{value}</span>
        </div>
    );
}

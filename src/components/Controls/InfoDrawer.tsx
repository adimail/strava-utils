import { Drawer } from "vaul";
import { useAppStore } from "@/store/useAppStore";
import { XIcon, MountainIcon, MoveIcon, MapIcon } from "lucide-react";

export function InfoDrawer() {
    const { isDrawerOpen, toggleDrawer, track, bbox } = useAppStore();

    if (!track || !bbox) return null;

    // Simple stats calculation
    const pointsCount = track.points.length;
    const startPoint = track.points[0];
    const endPoint = track.points[pointsCount - 1];

    // Calculate approx distance (Naïve implementation)
    // Real app should use Haversine
    const distance = "Calculating...";

    return (
        <Drawer.Root
            open={isDrawerOpen}
            onOpenChange={toggleDrawer}
            shouldScaleBackground
        >
            <Drawer.Portal>
                <Drawer.Overlay className="fixed inset-0 bg-black/60 z-50 backdrop-blur-sm" />
                <Drawer.Content className="bg-[#121212] flex flex-col rounded-t-[10px] h-[50vh] mt-24 fixed bottom-0 left-0 right-0 z-50 border-t border-white/10 outline-none">
                    <div className="p-4 bg-[#121212] rounded-t-[10px] flex-1">
                        <div className="mx-auto w-12 h-1.5 flex-shrink-0 rounded-full bg-white/10 mb-8" />

                        <div className="max-w-4xl mx-auto">
                            <div className="flex items-start justify-between mb-8">
                                <div>
                                    <h2 className="text-2xl font-bold text-white mb-2">{track.name}</h2>
                                    <p className="text-white/40 text-sm font-mono uppercase tracking-widest">
                                        GPX Analysis Report
                                    </p>
                                </div>
                                <button
                                    onClick={() => toggleDrawer(false)}
                                    className="p-2 hover:bg-white/10 rounded-full transition-colors"
                                >
                                    <XIcon className="w-6 h-6 text-white/60" />
                                </button>
                            </div>

                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                <StatCard
                                    label="Total Points"
                                    value={pointsCount.toLocaleString()}
                                    icon={<MapIcon className="w-4 h-4" />}
                                />
                                <StatCard
                                    label="Elevation Range"
                                    value={`${Math.round(bbox.minLat)}m - ${Math.round(bbox.maxLat)}m`}
                                    icon={<MountainIcon className="w-4 h-4" />}
                                    subtext="(Raw Extent)"
                                />
                                <StatCard
                                    label="Coordinate Center"
                                    value={`${bbox.centerLat.toFixed(4)}, ${bbox.centerLon.toFixed(4)}`}
                                    icon={<MoveIcon className="w-4 h-4" />}
                                />
                                <StatCard
                                    label="Status"
                                    value="Ready"
                                    icon={<ActivityIcon className="w-4 h-4" />}
                                    highlight
                                />
                            </div>

                            <div className="mt-8 p-4 rounded-lg bg-white/5 border border-white/5">
                                <h3 className="text-sm font-bold text-white/60 mb-2 uppercase">Debug Info</h3>
                                <code className="text-xs font-mono text-white/40 block">
                                    Bounds: [{bbox.minLat.toFixed(4)}, {bbox.minLon.toFixed(4)}] to [{bbox.maxLat.toFixed(4)}, {bbox.maxLon.toFixed(4)}]
                                </code>
                            </div>
                        </div>
                    </div>
                </Drawer.Content>
            </Drawer.Portal>
        </Drawer.Root>
    );
}

function StatCard({ label, value, icon, subtext, highlight }: any) {
    return (
        <div className={`p-4 rounded-xl border ${highlight ? 'bg-brand/5 border-brand/20' : 'bg-white/5 border-white/5'}`}>
            <div className="flex items-center gap-2 mb-2 text-white/40">
                {icon}
                <span className="text-xs font-bold uppercase tracking-wider">{label}</span>
            </div>
            <div className={`text-xl font-bold ${highlight ? 'text-brand' : 'text-white'}`}>
                {value}
            </div>
            {subtext && <div className="text-xs text-white/20 mt-1">{subtext}</div>}
        </div>
    );
}

function ActivityIcon(props: any) {
    return (
        <svg
            {...props}
            xmlns="http://www.w3.org/2000/svg"
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
        >
            <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
        </svg>
    )
}

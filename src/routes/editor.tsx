import { createFileRoute } from "@tanstack/react-router";
import { Scene } from "@/components/Canvas3D/Scene";
import { BottomControls } from "@/components/Controls/BottomControls";
import { InfoDrawer } from "@/components/Controls/InfoDrawer";
import { ElevationProfile } from "@/components/Controls/ElevationProfile";

export const Route = createFileRoute("/editor")({
    component: () => (
        <div className="w-full h-full relative">
            <Scene />
            <BottomControls />
            <InfoDrawer />
            <ElevationProfile />
            <div className="absolute top-4 right-4 z-10 pointer-events-none">
                <div className="px-3 py-1 bg-black/50 backdrop-blur-md rounded-full border border-white/10 text-[10px] font-mono text-white/60">
                    EPSG:3857 PROJECTION
                </div>
            </div>
        </div>
    ),
});
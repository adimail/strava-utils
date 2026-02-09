import { createFileRoute } from "@tanstack/react-router";
import { Scene } from "@/components/Canvas3D/Scene";
import { BottomControls } from "@/components/Controls/BottomControls";
import { InfoDrawer } from "@/components/Controls/InfoDrawer";
import { ElevationProfile } from "@/components/Controls/ElevationProfile";

export const Route = createFileRoute("/(app)/editor")({
    component: () => (
        <div className="w-full h-full relative">
            <Scene />
            <BottomControls />
            <InfoDrawer />
            <ElevationProfile />
        </div>
    ),
});
import { useAppStore } from "@/store/useAppStore";
import { Button } from "@/components/ui";
import { InfoIcon, LockIcon, UnlockIcon, RefreshCwIcon, ActivityIcon } from "lucide-react";
import { useState, useEffect } from "react";

export function BottomControls() {
    const {
        toggleDrawer,
        isCameraLocked,
        setCameraLocked,
        triggerCameraReset
    } = useAppStore();

    const [fps, setFps] = useState(60);

    // Fake FPS/Performance Monitor (Simulated)
    // In a real app, use three-stdlib Stats or similar
    useEffect(() => {
        const interval = setInterval(() => {
            setFps(Math.floor(58 + Math.random() * 4));
        }, 1000);
        return () => clearInterval(interval);
    }, []);

    return (
        <div className="fixed bottom-6 right-6 flex items-center gap-3 z-50">
            <div className="flex items-center gap-2 bg-black/80 backdrop-blur-md p-1.5 rounded-xl border border-white/10 shadow-xl">
                <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => toggleDrawer()}
                    className="h-9 w-9 text-white/70 hover:text-white hover:bg-white/10 rounded-lg"
                    title="Track Info"
                >
                    <InfoIcon className="w-5 h-5" />
                </Button>

                <div className="w-px h-5 bg-white/10" />

                <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setCameraLocked(!isCameraLocked)}
                    className={`h-9 w-9 rounded-lg transition-colors ${isCameraLocked
                        ? "text-brand bg-brand/10 hover:bg-brand/20"
                        : "text-white/70 hover:text-white hover:bg-white/10"
                        }`}
                    title={isCameraLocked ? "Unlock Camera" : "Lock Camera"}
                >
                    {isCameraLocked ? (
                        <LockIcon className="w-4 h-4" />
                    ) : (
                        <UnlockIcon className="w-4 h-4" />
                    )}
                </Button>

                <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => triggerCameraReset()}
                    className="h-9 w-9 text-white/70 hover:text-white hover:bg-white/10 rounded-lg"
                    title="Reset View"
                >
                    <RefreshCwIcon className="w-4 h-4" />
                </Button>
            </div>

            <div className="hidden md:flex items-center gap-3 bg-black/80 backdrop-blur-md px-4 py-2 rounded-xl border border-white/10 shadow-xl">
                <div className="flex items-center gap-2">
                    <ActivityIcon className="w-3.5 h-3.5 text-brand" />
                    <span className="text-xs font-bold text-brand uppercase tracking-wider">System</span>
                </div>
                <div className="w-px h-3 bg-white/10" />
                <span className="text-xs font-mono text-white/60">FPS: <span className="text-white">{fps}</span></span>
                <span className="text-xs font-mono text-white/60">MEM: <span className="text-white">-- MB</span></span>
            </div>
        </div>
    );
}

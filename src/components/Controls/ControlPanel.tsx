import { useRef, useLayoutEffect } from "react";
import { useLocation, useNavigate } from "@tanstack/react-router";
import { Button } from "@/components/ui";
import { UploadIcon } from "@/components/icons";
import { useAppStore } from "@/store/useAppStore";
import { parseGpx } from "@/processors/gpx/parseGpx";
import { computeBoundingBox } from "@/processors/gpx/computeBoundingBox";
import { ProjectionSystem } from "@/processors/projection/coordinateTransform";
import { generateTerrainGeometry } from "@/processors/terrain/generateTerrainGeometry";
import { projectRouteToTerrain } from "@/processors/route/projectRouteToTerrain";
import { exportStl } from "@/processors/mesh/exportStl";
import { terrainService } from "@/services/terrain";
import * as THREE from "three";
import { toast } from "react-hot-toast";
import { saveAs } from "file-saver";
import gsap from "gsap";

export function ControlPanel() {
    const fileInputRef = useRef<HTMLInputElement>(null);
    const settingsRef = useRef<HTMLDivElement>(null);
    const location = useLocation();
    const navigate = useNavigate();
    const isEditor = location.pathname === "/editor";

    const {
        settings,
        updateSetting,
        setProcessing,
        loadGpx,
        setGeometries,
        setElevationData,
        track,
        bbox,
        projection,
        terrainGeometry,
        routeGeometry,
        elevationData
    } = useAppStore();

    useLayoutEffect(() => {
        if (!settingsRef.current) return;

        if (isEditor) {
            gsap.to(settingsRef.current, {
                height: "auto",
                opacity: 1,
                duration: 0.4,
                ease: "power3.out",
                marginTop: 24,
                paddingTop: 24,
                force3D: true,
                overwrite: true,
                visibility: "visible"
            });
        } else {
            gsap.to(settingsRef.current, {
                height: 0,
                opacity: 0,
                duration: 0.3,
                ease: "power3.inOut",
                marginTop: 0,
                paddingTop: 0,
                force3D: true,
                overwrite: true,
                onComplete: () => {
                    if (settingsRef.current && !isEditor) {
                        settingsRef.current.style.visibility = "hidden";
                    }
                }
            });
        }
    }, [isEditor]);

    const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setProcessing(true);
        const toastId = toast.loading("Processing GPX...");

        try {
            // 1. Parse GPX
            const text = await file.text();
            const parsedTrack = await parseGpx(text);
            const computedBbox = computeBoundingBox(parsedTrack.points, settings.padding);
            const proj = new ProjectionSystem(computedBbox.centerLat, computedBbox.centerLon);

            // 2. Fetch Elevation
            let currentElevation: Float32Array | null = null;
            try {
                toast.loading("Fetching terrain data...", { id: toastId });
                const eleResponse = await terrainService.fetchElevation(computedBbox, settings.resolution);
                currentElevation = new Float32Array(eleResponse.data);
            } catch (err) {
                console.warn("Elevation fetch failed, falling back to flat plane", err);
                toast.error("Could not fetch terrain heights. Using flat plane.", { id: toastId });
                // We don't throw here, we continue with flat geometry
            }

            // 3. Update Store Data
            loadGpx(parsedTrack, computedBbox, proj);
            setElevationData(currentElevation);

            // 4. Generate Meshes
            rebuildGeometry(parsedTrack, computedBbox, proj, settings, currentElevation);

            toast.success("Ready for 3D View", { id: toastId });
            navigate({ to: "/editor" });

        } catch (err) {
            console.error(err);
            toast.error("Failed to process file", { id: toastId });
        } finally {
            setProcessing(false);
            if (fileInputRef.current) fileInputRef.current.value = "";
        }
    };

    const rebuildGeometry = (
        activeTrack = track,
        activeBbox = bbox,
        activeProj = projection,
        activeSettings = settings,
        activeElevation = elevationData
    ) => {
        if (!activeTrack || !activeBbox || !activeProj) return;

        const minXY = activeProj.toCartesian({ lat: activeBbox.minLat, lon: activeBbox.minLon });
        const maxXY = activeProj.toCartesian({ lat: activeBbox.maxLat, lon: activeBbox.maxLon });

        const terrainGeo = generateTerrainGeometry(activeElevation, {
            width: Math.abs(maxXY.x - minXY.x),
            height: Math.abs(maxXY.y - minXY.y),
            resolution: activeSettings.resolution,
            exaggeration: activeSettings.exaggeration
        });

        const routeGeo = projectRouteToTerrain(activeTrack.points, activeProj);
        setGeometries(terrainGeo, routeGeo);
    };

    const handleUpdateSetting = (key: keyof typeof settings, value: number) => {
        updateSetting(key, value);
        if (track) {
            rebuildGeometry(track, bbox!, projection!, { ...settings, [key]: value }, elevationData);
        }
    };

    const handleExport = () => {
        if (!terrainGeometry || !routeGeometry) return;
        const group = new THREE.Group();
        group.add(new THREE.Mesh(terrainGeometry));
        group.add(new THREE.Mesh(routeGeometry));

        const blob = exportStl(group);
        saveAs(blob, "terrain-model.stl");
        toast.success("STL Exported");
    };

    return (
        <div className="p-6 space-y-8">
            <div className="space-y-3">
                <h3 className="text-xs font-bold text-white/40 uppercase tracking-widest">
                    Source Data
                </h3>

                <input
                    type="file"
                    accept=".gpx"
                    ref={fileInputRef}
                    className="hidden"
                    onChange={handleFileUpload}
                />

                <div
                    onClick={() => fileInputRef.current?.click()}
                    className="
                        group relative w-full aspect-[2/1] 
                        rounded-xl border-2 border-dashed border-white/10 
                        hover:border-brand/50 hover:bg-white/5 
                        transition-all duration-200 cursor-pointer flex flex-col items-center justify-center gap-2
                        active:scale-[0.98]
                    "
                >
                    <UploadIcon className="text-white/20 group-hover:text-brand transition-colors" />
                    <span className="text-xs font-bold text-white/40 group-hover:text-white transition-colors">
                        {track ? "Replace GPX" : "Upload GPX File"}
                    </span>
                </div>

                {track && (
                    <div className="bg-white/5 rounded-lg p-3 border border-white/10">
                        <p className="text-[10px] uppercase text-white/40 font-bold mb-1">Active Track</p>
                        <p className="text-sm text-brand font-mono truncate">{track.name}</p>
                    </div>
                )}
            </div>

            <div
                ref={settingsRef}
                className="space-y-6 border-t border-white/5 overflow-hidden"
                style={{ height: 0, opacity: 0, visibility: 'hidden' }}
            >
                <h3 className="text-xs font-bold text-white/40 uppercase tracking-widest">
                    Mesh Settings
                </h3>

                <div className="space-y-3">
                    <div className="flex justify-between">
                        <label className="text-xs text-text-secondary">Vertical Exaggeration</label>
                        <span className="text-xs font-mono text-brand">x{settings.exaggeration}</span>
                    </div>
                    <input
                        type="range"
                        min="0.5"
                        max="5"
                        step="0.1"
                        value={settings.exaggeration}
                        onChange={(e) => handleUpdateSetting('exaggeration', parseFloat(e.target.value))}
                        className="w-full accent-brand h-1 bg-white/10 rounded-lg appearance-none cursor-pointer"
                    />
                </div>

                <div className="space-y-2">
                    <label className="text-xs text-text-secondary">Grid Resolution</label>
                    <div className="grid grid-cols-2 gap-2">
                        {[64, 128, 256, 512].map((res) => (
                            <button
                                key={res}
                                onClick={() => handleUpdateSetting('resolution', res)}
                                className={`
                                    py-2 text-xs font-mono rounded-lg border transition-all duration-200
                                    active:scale-95
                                    ${settings.resolution === res
                                        ? 'bg-brand text-black border-brand font-bold shadow-[0_0_15px_rgba(253,224,71,0.2)]'
                                        : 'bg-white/5 text-text-secondary border-white/10 hover:border-white/20'}
                                `}
                            >
                                {res}
                            </button>
                        ))}
                    </div>
                </div>
                <div className="pt-6 border-t border-white/5">
                    <Button
                        variant="primary"
                        className="w-full"
                        disabled={!terrainGeometry}
                        onClick={handleExport}
                    >
                        Download STL
                    </Button>
                </div>
            </div>
        </div>
    );
}

import { useRef, useLayoutEffect } from "react";
import { useLocation, useNavigate } from "@tanstack/react-router";
import { Button } from "@/components/ui";
import { UploadIcon } from "@/components/icons";
import { useAppStore } from "@/store/useAppStore";
import { useStreamingTerrain } from "@/hooks/useStreamingTerrain";
import { parseGpx } from "@/processors/gpx/parseGpx";
import { computeBoundingBox } from "@/processors/gpx/computeBoundingBox";
import { ProjectionSystem } from "@/processors/projection/coordinateTransform";
import { generateTerrainGeometry } from "@/processors/terrain/generateTerrainGeometry";
import { projectRouteToTerrain } from "@/processors/route/projectRouteToTerrain";
import { exportStl } from "@/processors/mesh/exportStl";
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
        track,
        bbox,
        projection,
        terrainGeometry,
        routeGeometry,
        elevationGrid
    } = useAppStore();

    const { data: streamingData, isLoading: isLoadingTerrain } = useStreamingTerrain({
        bbox,
        resolution: settings.resolution,
        enabled: !!track && !!terrainGeometry
    });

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
        const toastId = toast.loading("Parsing GPX...");

        try {
            const text = await file.text();
            const parsedTrack = await parseGpx(text);
            const computedBbox = computeBoundingBox(parsedTrack.points, settings.padding);
            const proj = new ProjectionSystem(computedBbox.centerLat, computedBbox.centerLon);

            loadGpx(parsedTrack, computedBbox, proj);

            const minXY = proj.toCartesian({ lat: computedBbox.minLat, lon: computedBbox.minLon });
            const maxXY = proj.toCartesian({ lat: computedBbox.maxLat, lon: computedBbox.maxLon });

            const terrainGeo = generateTerrainGeometry(null, {
                width: Math.abs(maxXY.x - minXY.x),
                height: Math.abs(maxXY.y - minXY.y),
                resolution: settings.resolution,
                exaggeration: settings.exaggeration
            });

            const routeGeo = projectRouteToTerrain(parsedTrack.points, proj);
            setGeometries(terrainGeo, routeGeo);

            navigate({ to: "/editor" });
            toast.success("Track Loaded - Fetching terrain...", { id: toastId });

        } catch (err) {
            console.error(err);
            toast.error("Failed to process file", { id: toastId });
        } finally {
            setProcessing(false);
            if (fileInputRef.current) fileInputRef.current.value = "";
        }
    };

    const handleUpdateSetting = (key: keyof typeof settings, value: number) => {
        updateSetting(key, value);

        if (track && bbox && projection) {
            if (key === 'resolution') {
                const minXY = projection.toCartesian({ lat: bbox.minLat, lon: bbox.minLon });
                const maxXY = projection.toCartesian({ lat: bbox.maxLat, lon: bbox.maxLon });

                const terrainGeo = generateTerrainGeometry(null, {
                    width: Math.abs(maxXY.x - minXY.x),
                    height: Math.abs(maxXY.y - minXY.y),
                    resolution: value,
                    exaggeration: settings.exaggeration
                });

                const routeGeo = projectRouteToTerrain(track.points, projection);
                setGeometries(terrainGeo, routeGeo);
            } else if (key === 'exaggeration' && terrainGeometry && elevationGrid) {
                const posAttribute = terrainGeometry.attributes.position;

                for (let i = 0; i < posAttribute.count; i++) {
                    const height = elevationGrid.data[i] * value;
                    posAttribute.setY(i, height);
                }

                posAttribute.needsUpdate = true;
                terrainGeometry.computeVertexNormals();
            }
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

    const progressPercent = elevationGrid
        ? Math.round((elevationGrid.completedBatches / elevationGrid.totalBatches) * 100)
        : 0;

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

                {isLoadingTerrain && (
                    <div className="bg-brand/10 rounded-lg p-3 border border-brand/20">
                        <div className="flex items-center justify-between mb-2">
                            <p className="text-[10px] uppercase text-brand font-bold">Loading Terrain</p>
                            <p className="text-xs text-brand font-mono">{progressPercent}%</p>
                        </div>
                        <div className="w-full bg-white/10 rounded-full h-1.5">
                            <div
                                className="bg-brand h-1.5 rounded-full transition-all duration-300"
                                style={{ width: `${progressPercent}%` }}
                            />
                        </div>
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
                                disabled={isLoadingTerrain}
                                className={`
                                    py-2 text-xs font-mono rounded-lg border transition-all duration-200
                                    active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed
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
                        disabled={!terrainGeometry || isLoadingTerrain}
                        onClick={handleExport}
                    >
                        Download STL
                    </Button>
                </div>
            </div>
        </div>
    );
}
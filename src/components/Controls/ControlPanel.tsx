import { useRef } from "react";
import { Button } from "@/components/ui";
import { UploadIcon } from "@/components/icons";
import { useAppStore } from "@/store/useAppStore";
import { parseGpx } from "@/processors/gpx/parseGpx";
import { computeBoundingBox } from "@/processors/gpx/computeBoundingBox";
import { ProjectionSystem } from "@/processors/projection/coordinateTransform";
import { generateTerrainGeometry } from "@/processors/terrain/generateTerrainGeometry";
import { projectRouteToTerrain } from "@/processors/route/projectRouteToTerrain";
import { exportStl } from "@/processors/mesh/exportStl";
import * as THREE from "three";
import { toast } from "react-hot-toast";
import { saveAs } from "file-saver";

export function ControlPanel() {
    const fileInputRef = useRef<HTMLInputElement>(null);

    const {
        isProcessing,
        settings,
        updateSetting,
        setProcessing,
        loadGpx,
        setGeometries,
        track,
        bbox,
        projection,
        terrainGeometry,
        routeGeometry
    } = useAppStore();

    const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setProcessing(true);
        const toastId = toast.loading("Parsing GPX...");

        try {
            const text = await file.text();
            const parsedTrack = await parseGpx(text);

            // Calculate Bounds
            const computedBbox = computeBoundingBox(parsedTrack.points, settings.padding);

            // Setup Projection centered on track
            const proj = new ProjectionSystem(computedBbox.centerLat, computedBbox.centerLon);

            loadGpx(parsedTrack, computedBbox, proj);

            // Trigger Initial Build
            rebuildGeometry(parsedTrack, computedBbox, proj, settings);

            toast.success("GPX Loaded", { id: toastId });
        } catch (err) {
            console.error(err);
            toast.error("Failed to load GPX", { id: toastId });
        } finally {
            setProcessing(false);
            if (fileInputRef.current) fileInputRef.current.value = "";
        }
    };

    const rebuildGeometry = (
        activeTrack = track,
        activeBbox = bbox,
        activeProj = projection,
        activeSettings = settings
    ) => {
        if (!activeTrack || !activeBbox || !activeProj) return;

        const minXY = activeProj.toCartesian({ lat: activeBbox.minLat, lon: activeBbox.minLon });
        const maxXY = activeProj.toCartesian({ lat: activeBbox.maxLat, lon: activeBbox.maxLon });

        const width = Math.abs(maxXY.x - minXY.x);
        const height = Math.abs(maxXY.y - minXY.y);

        const terrainGeo = generateTerrainGeometry(null, {
            width,
            height,
            resolution: activeSettings.resolution,
            exaggeration: activeSettings.exaggeration
        });

        const routeGeo = projectRouteToTerrain(activeTrack.points, activeProj);
        setGeometries(terrainGeo, routeGeo);
    };

    const handleUpdateSetting = (key: keyof typeof settings, value: number) => {
        updateSetting(key, value);
        if (track) {
            rebuildGeometry(track, bbox!, projection!, { ...settings, [key]: value });
        }
    };

    const handleExport = () => {
        if (!terrainGeometry || !routeGeometry) return;
        const group = new THREE.Group();
        const tMesh = new THREE.Mesh(terrainGeometry);
        const rMesh = new THREE.Mesh(routeGeometry);
        group.add(tMesh);
        group.add(rMesh);

        const blob = exportStl(group);
        saveAs(blob, "terrain-model.stl");
        toast.success("STL Exported");
    };

    return (
        <div className="p-6 space-y-8">
            {/* Upload Section */}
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
                        transition-all cursor-pointer flex flex-col items-center justify-center gap-2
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
                        <p className="text-xs text-text-secondary mt-1">{track.points.length} points processed</p>
                    </div>
                )}
            </div>

            {/* Parameters */}
            <div className="space-y-6 pt-6 border-t border-white/5">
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
                                    py-2 text-xs font-mono rounded-lg border transition-all
                                    ${settings.resolution === res
                                        ? 'bg-brand text-black border-brand font-bold'
                                        : 'bg-white/5 text-text-secondary border-white/10 hover:border-white/20'}
                                `}
                            >
                                {res}
                            </button>
                        ))}
                    </div>
                </div>
            </div>

            {/* Export */}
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
    );
}

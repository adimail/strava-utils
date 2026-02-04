import { useRef } from "react";
import { Card, CardTitle, CardDescription, Button, Input } from "@/components/ui";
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
            // Reset input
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

        // 1. Calculate Dimensions in Meters
        const minXY = activeProj.toCartesian({ lat: activeBbox.minLat, lon: activeBbox.minLon });
        const maxXY = activeProj.toCartesian({ lat: activeBbox.maxLat, lon: activeBbox.maxLon });

        const width = Math.abs(maxXY.x - minXY.x);
        const height = Math.abs(maxXY.y - minXY.y); // Z in Projection, Y in 2D Plane

        // 2. Generate Terrain (Placeholder heightmap for now)
        const terrainGeo = generateTerrainGeometry(null, {
            width,
            height,
            resolution: activeSettings.resolution,
            exaggeration: activeSettings.exaggeration
        });

        // 3. Project Route
        const routeGeo = projectRouteToTerrain(activeTrack.points, activeProj);

        setGeometries(terrainGeo, routeGeo);
    };

    const handleUpdateSetting = (key: keyof typeof settings, value: number) => {
        updateSetting(key, value);
        // Debounce this in production, but for now direct rebuild
        if (track) {
            // Small timeout to allow state update to propagate if needed, 
            // but here we pass new settings directly
            rebuildGeometry(track, bbox!, projection!, { ...settings, [key]: value });
        }
    };

    const handleExport = () => {
        if (!terrainGeometry || !routeGeometry) return;

        // Create a temporary group to export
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
        <Card className="h-full overflow-y-auto">
            <CardTitle className="text-left mb-6">Terrain Controls</CardTitle>

            <div className="space-y-6">
                {/* Upload Section */}
                <div className="space-y-2">
                    <label className="text-xs font-bold text-white/40 uppercase tracking-widest">
                        Source File
                    </label>
                    <input
                        type="file"
                        accept=".gpx"
                        ref={fileInputRef}
                        className="hidden"
                        onChange={handleFileUpload}
                    />
                    <Button
                        className="w-full"
                        onClick={() => fileInputRef.current?.click()}
                        state={isProcessing ? "loading" : "default"}
                    >
                        <UploadIcon className="mr-2" />
                        {track ? "Replace GPX" : "Upload GPX"}
                    </Button>
                    {track && (
                        <p className="text-xs text-brand font-mono truncate">
                            {track.name}
                        </p>
                    )}
                </div>

                {/* Parameters */}
                <div className="space-y-4 pt-4 border-t border-white/5">
                    <div className="space-y-1">
                        <label className="text-xs font-bold text-white/40 uppercase tracking-widest">
                            Vertical Scale (x{settings.exaggeration})
                        </label>
                        <input
                            type="range"
                            min="0.5"
                            max="5"
                            step="0.1"
                            value={settings.exaggeration}
                            onChange={(e) => handleUpdateSetting('exaggeration', parseFloat(e.target.value))}
                            className="w-full accent-brand"
                        />
                    </div>

                    <div className="space-y-1">
                        <label className="text-xs font-bold text-white/40 uppercase tracking-widest">
                            Resolution ({settings.resolution})
                        </label>
                        <select
                            value={settings.resolution}
                            onChange={(e) => handleUpdateSetting('resolution', parseInt(e.target.value))}
                            className="w-full bg-white/5 border border-white/10 rounded-lg p-2 text-sm text-white"
                        >
                            <option value="64">Low (64)</option>
                            <option value="128">Medium (128)</option>
                            <option value="256">High (256)</option>
                            <option value="512">Ultra (512)</option>
                        </select>
                    </div>
                </div>

                {/* Export */}
                <div className="pt-4 border-t border-white/5">
                    <Button
                        variant="secondary"
                        className="w-full"
                        disabled={!terrainGeometry}
                        onClick={handleExport}
                    >
                        Export STL
                    </Button>
                </div>
            </div>
        </Card>
    );
}
import { useRef, useLayoutEffect } from "react";
import { useLocation, useNavigate } from "@tanstack/react-router";
import { Button, Checkbox } from "@/components/ui";
import { Upload } from "lucide-react";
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
    elevationGrid,
    minElevation,
    showMapLayers,
    toggleMapLayer,
    layerStyles,
    setLayerStyle,
  } = useAppStore();

  const { isLoading: isLoadingTerrain } = useStreamingTerrain({
    bbox,
    resolution: settings.resolution,
    enabled: !!track && !!terrainGeometry,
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
        visibility: "visible",
      });
    } else {
      gsap.to(settingsRef.current, {
        height: 0,
        opacity: 0,
        duration: 0.3,
        ease: "power3.inOut",
        marginTop: 0,
        paddingTop: 0,
        onComplete: () => {
          if (settingsRef.current && !isEditor)
            settingsRef.current.style.visibility = "hidden";
        },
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
      const computedBbox = computeBoundingBox(
        parsedTrack.points,
        settings.padding,
      );
      const proj = new ProjectionSystem(
        computedBbox.centerLat,
        computedBbox.centerLon,
      );
      loadGpx(parsedTrack, computedBbox, proj);
      const terrainGeo = generateTerrainGeometry(null, proj, computedBbox, {
        resolution: settings.resolution,
        baseThickness: settings.exaggeration,
        minElevation: parsedTrack.stats.minEle,
        verticalExaggeration: settings.verticalExaggeration,
      });
      const routeGeo = projectRouteToTerrain(
        parsedTrack.points,
        proj,
        null,
        computedBbox,
        parsedTrack.stats.minEle,
        settings.verticalExaggeration,
        settings.routeHeight,
        settings.routeWidth,
      );
      setGeometries(terrainGeo, routeGeo);
      navigate({ to: "/editor" });
      toast.success("Track Loaded", { id: toastId });
    } catch (err) {
      toast.error("Failed to process file", { id: toastId });
    } finally {
      setProcessing(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleUpdateSetting = (key: keyof typeof settings, value: number) => {
    updateSetting(key, value);

    if (key === "resolution" && track && bbox && projection) {
      setProcessing(true);
      const toastId = toast.loading("Rebuilding mesh...");

      setTimeout(() => {
        const terrainGeo = generateTerrainGeometry(null, projection, bbox, {
          resolution: value,
          baseThickness: settings.exaggeration,
          minElevation: minElevation,
          verticalExaggeration: settings.verticalExaggeration,
        });

        const routeGeo = projectRouteToTerrain(
          track.points,
          projection,
          elevationGrid,
          bbox,
          minElevation,
          settings.verticalExaggeration,
          settings.routeHeight,
          settings.routeWidth,
        );

        setGeometries(terrainGeo, routeGeo);
        setProcessing(false);
        toast.success("Mesh updated", { id: toastId });
      }, 50);
    }
  };

  const handleExport = () => {
    if (!terrainGeometry || !routeGeometry) return;
    const group = new THREE.Group();
    group.add(new THREE.Mesh(terrainGeometry));
    group.add(new THREE.Mesh(routeGeometry));
    const blob = exportStl(group);
    saveAs(blob, "terrain-model.stl");
  };

  const progressPercent =
    elevationGrid && elevationGrid.totalChunks > 0
      ? Math.round(
          (elevationGrid.completedChunks / elevationGrid.totalChunks) * 100,
        )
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
          className="group relative w-full aspect-[2/1] rounded-xl border-2 border-dashed border-white/10 hover:border-brand/50 hover:bg-white/5 transition-all duration-200 cursor-pointer flex flex-col items-center justify-center gap-2 active:scale-[0.98]"
        >
          <Upload className="text-white/20 group-hover:text-brand transition-colors" />
          <span className="text-xs font-bold text-white/40 group-hover:text-white transition-colors">
            {track ? "Replace GPX" : "Upload GPX File"}
          </span>
        </div>
        {track && (
          <div className="bg-white/5 rounded-lg p-3 border border-white/10">
            <p className="text-[10px] uppercase text-white/40 font-bold mb-1">
              Active Track
            </p>
            <p className="text-sm text-brand font-mono truncate">
              {track.name}
            </p>
          </div>
        )}
        {isLoadingTerrain && (
          <div className="bg-brand/10 rounded-lg p-3 border border-brand/20">
            <div className="flex items-center justify-between mb-2">
              <p className="text-[10px] uppercase text-brand font-bold">
                Loading Terrain
              </p>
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
        style={{ height: 0, opacity: 0, visibility: "hidden" }}
      >
        <h3 className="text-xs font-bold text-white/40 uppercase tracking-widest">
          Mesh Settings
        </h3>
        <div className="space-y-3">
          <div className="flex justify-between">
            <label className="text-xs text-text-secondary">
              Base Thickness
            </label>
            <span className="text-xs font-mono text-brand">
              {settings.exaggeration.toFixed(0)}m
            </span>
          </div>
          <input
            type="range"
            min="10"
            max="500"
            step="5"
            value={settings.exaggeration}
            onChange={(e) =>
              handleUpdateSetting("exaggeration", parseFloat(e.target.value))
            }
            className="w-full accent-brand h-1 bg-white/10 rounded-lg appearance-none cursor-pointer"
          />
        </div>
        <div className="space-y-3">
          <div className="flex justify-between">
            <label className="text-xs text-text-secondary">
              Vertical Exaggeration
            </label>
            <span className="text-xs font-mono text-brand">
              {settings.verticalExaggeration.toFixed(1)}x
            </span>
          </div>
          <input
            type="range"
            min="0.1"
            max="5"
            step="0.1"
            value={settings.verticalExaggeration}
            onChange={(e) =>
              handleUpdateSetting(
                "verticalExaggeration",
                parseFloat(e.target.value),
              )
            }
            className="w-full accent-brand h-1 bg-white/10 rounded-lg appearance-none cursor-pointer"
          />
        </div>
        <div className="space-y-3">
          <div className="flex justify-between">
            <label className="text-xs text-text-secondary">Route Height</label>
            <span className="text-xs font-mono text-brand">
              {settings.routeHeight.toFixed(0)}m
            </span>
          </div>
          <input
            type="range"
            min="1"
            max="100"
            step="1"
            value={settings.routeHeight}
            onChange={(e) =>
              updateSetting("routeHeight", parseFloat(e.target.value))
            }
            className="w-full accent-brand h-1 bg-white/10 rounded-lg appearance-none cursor-pointer"
          />
        </div>
        <div className="space-y-3">
          <div className="flex justify-between">
            <label className="text-xs text-text-secondary">Route Width</label>
            <span className="text-xs font-mono text-brand">
              {settings.routeWidth.toFixed(0)}m
            </span>
          </div>
          <input
            type="range"
            min="1"
            max="50"
            step="1"
            value={settings.routeWidth}
            onChange={(e) =>
              updateSetting("routeWidth", parseFloat(e.target.value))
            }
            className="w-full accent-brand h-1 bg-white/10 rounded-lg appearance-none cursor-pointer"
          />
        </div>
        <div className="space-y-2">
          <label className="text-xs text-text-secondary">Grid Resolution</label>
          <div className="grid grid-cols-2 gap-2">
            {[64, 128, 256, 512].map((res) => (
              <button
                key={res}
                onClick={() => handleUpdateSetting("resolution", res)}
                disabled={isLoadingTerrain}
                className={`py-2 text-xs font-mono rounded-lg border transition-all duration-200 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed ${settings.resolution === res ? "bg-brand text-black border-brand font-bold" : "bg-white/5 text-text-secondary border-white/10 hover:border-white/20"}`}
              >
                {res}
              </button>
            ))}
          </div>
        </div>

        <div className="pt-6 border-t border-white/5 space-y-4">
          <h3 className="text-xs font-bold text-white/40 uppercase tracking-widest mb-4">
            Map Overlays
          </h3>
          <div className="space-y-3">
            <LayerControl
              label="Transportation / Roads"
              active={showMapLayers.roads}
              color={layerStyles.roads.color}
              onToggle={() => toggleMapLayer("roads")}
              onColorChange={(c) => setLayerStyle("roads", { color: c })}
            />
            <LayerControl
              label="Water Bodies"
              active={showMapLayers.water}
              color={layerStyles.water.color}
              onToggle={() => toggleMapLayer("water")}
              onColorChange={(c) => setLayerStyle("water", { color: c })}
            />
            <LayerControl
              label="Landuse / Forests"
              active={showMapLayers.landuse}
              color={layerStyles.landuse.color}
              onToggle={() => toggleMapLayer("landuse")}
              onColorChange={(c) => setLayerStyle("landuse", { color: c })}
            />
            <LayerControl
              label="Buildings"
              active={showMapLayers.buildings}
              color={layerStyles.buildings.color}
              onToggle={() => toggleMapLayer("buildings")}
              onColorChange={(c) => setLayerStyle("buildings", { color: c })}
            />
            <Checkbox
              label="Points of Interest"
              checked={showMapLayers.pois}
              onChange={() => toggleMapLayer("pois")}
            />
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

function LayerControl({
  label,
  active,
  color,
  onToggle,
  onColorChange,
}: {
  label: string;
  active: boolean;
  color: string;
  onToggle: () => void;
  onColorChange: (color: string) => void;
}) {
  return (
    <div className="flex items-center justify-between group">
      <Checkbox label={label} checked={active} onChange={onToggle} />
      {active && (
        <div className="relative w-6 h-6 rounded-full overflow-hidden border border-white/20 cursor-pointer hover:scale-110 transition-transform bg-black">
          <input
            type="color"
            value={color}
            onChange={(e) => onColorChange(e.target.value)}
            className="absolute -top-2 -left-2 w-10 h-10 p-0 m-0 border-0 bg-transparent cursor-pointer opacity-0"
          />
          <div className="w-full h-full" style={{ backgroundColor: color }} />
        </div>
      )}
    </div>
  );
}

import { useTopographerStore } from "@/store/useTopographerStore";
import {
  generateSTL,
  buildTerrainSolid,
  buildRouteSolid,
  rescaleGeometriesToPrintSize,
} from "@/lib/exportSTL";
import { generateOBJ } from "@/lib/exportUtils";
import { Download } from "lucide-react";
import { toast } from "react-hot-toast";
import { useState } from "react";
import JSZip from "jszip";
import * as THREE from "three";

const PRINT_TARGET_MM = 150;

export function ExportSTLButton() {
  const {
    elevationData,
    routePath,
    mapGeometries,
    metadata,
    settings,
    visualScale,
    loadingPhase,
  } = useTopographerStore();

  const [isExporting, setIsExporting] = useState(false);

  const hasData = !!elevationData && !!metadata;
  if (!hasData) return null;

  const isReady =
    loadingPhase === "COMPLETE" ||
    loadingPhase === "MAP" ||
    loadingPhase === "ROUTE";

  const handleExport = async () => {
    if (!elevationData || !metadata) {
      toast.error("No terrain data to export.");
      return;
    }

    setIsExporting(true);
    const toastId = toast.loading("Building 3D Model Archive...");

    await new Promise((r) => setTimeout(r, 100));

    try {
      const terrainGeo = buildTerrainSolid({
        elevationData,
        dimWidth: metadata.dimensions.width,
        dimHeight: metadata.dimensions.height,
        resolution: settings.resolution,
        exaggeration: settings.exaggeration,
        verticalExaggeration: settings.verticalExaggeration,
        minElevation: metadata.stats.minEle,
        visualScale,
      });

      let routeGeo: THREE.BufferGeometry | null = null;
      if (routePath && routePath.length >= 2) {
        routeGeo = buildRouteSolid({
          routePath,
          elevationData,
          dimWidth: metadata.dimensions.width,
          dimHeight: metadata.dimensions.height,
          resolution: settings.resolution,
          exaggeration: settings.exaggeration,
          verticalExaggeration: settings.verticalExaggeration,
          routeWidth: settings.routeWidth,
          routeHeight: settings.routeHeight,
          minElevation: metadata.stats.minEle,
          visualScale,
        });
      }

      const featureGeos: Record<string, THREE.BufferGeometry> = {};
      Object.entries(mapGeometries).forEach(([k, v]) => {
        featureGeos[k] = v.clone();
      });

      const allGeos = [terrainGeo, ...Object.values(featureGeos)];
      if (routeGeo) allGeos.push(routeGeo);

      rescaleGeometriesToPrintSize(
        allGeos,
        metadata.dimensions.width,
        metadata.dimensions.height,
        visualScale,
        PRINT_TARGET_MM,
      );

      const zip = new JSZip();
      const trackName = metadata.name?.replace(/[^a-z0-9]/gi, "_") ?? "terrain";

      if (routeGeo) {
        const routeStl = generateSTL([routeGeo]);
        zip.file("route.stl", routeStl);
      }

      const terrainOnlyGeos = [terrainGeo, ...Object.values(featureGeos)];
      const terrainStl = generateSTL(terrainOnlyGeos);
      zip.file("terrain.stl", terrainStl);

      const combinedStl = generateSTL(allGeos);
      zip.file("combined.stl", combinedStl);

      const objMap: Record<string, THREE.BufferGeometry> = {
        Terrain: terrainGeo,
        ...featureGeos,
      };
      if (routeGeo) objMap["Route"] = routeGeo;

      const objString = generateOBJ(objMap);
      zip.file("model.obj", objString);

      const content = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(content);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${trackName}_3d_export.zip`;
      a.click();
      URL.revokeObjectURL(url);

      allGeos.forEach((g) => g.dispose());
      toast.success("Export complete!", { id: toastId });
    } catch (e) {
      console.error(e);
      toast.error("Export failed.", { id: toastId });
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <button
      onClick={handleExport}
      disabled={isExporting}
      className={`
        group flex items-center justify-center gap-2 w-full px-4 py-3 rounded-xl
        border text-xs font-bold uppercase tracking-widest transition-all duration-200
        disabled:opacity-50 disabled:cursor-wait active:scale-95
        ${
          isReady
            ? "bg-brand/10 border-brand/30 text-brand hover:bg-brand/20 hover:border-brand/60"
            : "bg-white/5 border-white/10 text-white/30 cursor-default"
        }
      `}
    >
      <Download
        size={14}
        className={
          isExporting
            ? "animate-bounce"
            : "group-hover:-translate-y-0.5 transition-transform"
        }
      />
      {isExporting ? "Building Archive..." : "Export 3D Model"}
    </button>
  );
}

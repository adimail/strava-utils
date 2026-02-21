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

    // Allow UI to update before heavy computation
    await new Promise((r) => setTimeout(r, 50));

    try {
      // 1. Generate base geometries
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

      // Clone map feature geometries so we can mutate them safely
      const featureGeos: Record<string, THREE.BufferGeometry> = {};
      Object.entries(mapGeometries).forEach(([k, v]) => {
        featureGeos[k] = v.clone();
      });

      // 2. Rescale everything uniformly to print size
      const allGeos = [terrainGeo, ...Object.values(featureGeos)];
      if (routeGeo) allGeos.push(routeGeo);

      rescaleGeometriesToPrintSize(
        allGeos,
        metadata.dimensions.width,
        metadata.dimensions.height,
        visualScale,
        PRINT_TARGET_MM,
      );

      // 3. Build ZIP archive
      const zip = new JSZip();
      const trackName = metadata.name?.replace(/[^a-z0-9]/gi, "_") ?? "terrain";

      // A. route.stl
      if (routeGeo) {
        const routeStl = generateSTL([routeGeo]);
        zip.file("route.stl", routeStl);
      }

      // B. terrain.stl (terrain + buildings + water)
      const terrainOnlyGeos = [terrainGeo, ...Object.values(featureGeos)];
      const terrainStl = generateSTL(terrainOnlyGeos);
      zip.file("terrain.stl", terrainStl);

      // C. combined.stl (everything merged)
      const combinedStl = generateSTL(allGeos);
      zip.file("combined.stl", combinedStl);

      // D. model.obj (named objects for Blender etc.)
      const objMap: Record<string, THREE.BufferGeometry> = {
        Terrain: terrainGeo,
        ...featureGeos,
      };
      if (routeGeo) objMap["Route"] = routeGeo;

      const objString = generateOBJ(objMap);
      zip.file("model.obj", objString);

      // 4. Generate and trigger download
      const content = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(content);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${trackName}_3d_export.zip`;
      a.click();
      URL.revokeObjectURL(url);

      // Cleanup GPU-side geometry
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
      title={
        isReady
          ? "Download ZIP containing STL and OBJ files (15 cm scale)"
          : "Waiting for terrain..."
      }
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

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
import { useState, useCallback, useMemo } from "react";
import JSZip from "jszip";
import * as THREE from "three";

const PRINT_TARGET_MM = 150;

export function ExportSTLButton() {
  const {
    elevationData,
    routePath,
    mapGeometries,
    labelGeometries,
    metadata,
    settings,
    visualScale,
    loadingPhase,
  } = useTopographerStore();

  const [isExporting, setIsExporting] = useState(false);

  const isReady = useMemo(
    () =>
      loadingPhase === "COMPLETE" ||
      loadingPhase === "MAP" ||
      loadingPhase === "ROUTE",
    [loadingPhase],
  );

  const handleExport = useCallback(async () => {
    if (!elevationData || !metadata || isExporting) return;

    const now = new Date();

    const timestamp =
      [
        now.getFullYear(),
        String(now.getMonth() + 1).padStart(2, "0"),
        String(now.getDate()).padStart(2, "0"),
      ].join("-") +
      "_" +
      [
        String(now.getHours()).padStart(2, "0"),
        String(now.getMinutes()).padStart(2, "0"),
        String(now.getSeconds()).padStart(2, "0"),
      ].join("-");

    setIsExporting(true);
    const toastId = toast.loading("Building 3D Model Archive...");

    requestAnimationFrame(async () => {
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

        const featureGeos = Object.fromEntries(
          Object.entries(mapGeometries).map(([k, v]) => [k, v.clone()]),
        );

        const textGeos = Object.fromEntries(
          Object.entries(labelGeometries).map(([k, v]) => [k, v.clone()]),
        );

        const allGeos: THREE.BufferGeometry[] = [
          terrainGeo,
          ...Object.values(featureGeos),
          ...Object.values(textGeos),
          ...(routeGeo ? [routeGeo] : []),
        ];

        rescaleGeometriesToPrintSize(
          allGeos,
          metadata.dimensions.width,
          metadata.dimensions.height,
          visualScale,
          PRINT_TARGET_MM,
        );

        const zip = new JSZip();
        const trackName =
          metadata.name?.replace(/[^a-z0-9]/gi, "_") ?? "terrain";

        if (routeGeo) {
          zip.file("route.stl", generateSTL([routeGeo]));
        }

        zip.file(
          "terrain.stl",
          generateSTL([
            terrainGeo,
            ...Object.values(featureGeos),
            ...Object.values(textGeos),
          ]),
        );

        zip.file("combined.stl", generateSTL(allGeos));

        zip.file(
          "export_info.txt",
          `Exported: ${now.toISOString()}
Model: ${trackName}
Print Size Target: ${PRINT_TARGET_MM}mm`,
        );

        const objMap: Record<string, THREE.BufferGeometry> = {
          Terrain: terrainGeo,
          ...featureGeos,
          ...textGeos,
          ...(routeGeo ? { Route: routeGeo } : {}),
        };

        zip.file("model.obj", generateOBJ(objMap));

        const blob = await zip.generateAsync({
          type: "blob",
          compression: "DEFLATE",
          compressionOptions: { level: 6 },
        });

        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `${trackName}_3d_export_${timestamp}.zip`;
        a.click();
        URL.revokeObjectURL(url);

        allGeos.forEach((g) => g.dispose());

        toast.success("Export complete!", { id: toastId });
      } catch (err) {
        console.error(err);
        toast.error("Export failed.", { id: toastId });
      } finally {
        setIsExporting(false);
      }
    });
  }, [
    elevationData,
    metadata,
    routePath,
    mapGeometries,
    labelGeometries,
    settings,
    visualScale,
    isExporting,
  ]);

  if (!elevationData || !metadata) return null;

  return (
    <button
      onClick={handleExport}
      disabled={!isReady || isExporting}
      className={`
      group relative w-full flex items-center justify-center gap-3
      h-11 rounded-lg
      bg-neutral-900
      border border-neutral-800
      text-neutral-200 text-sm font-medium
      transition-all duration-200 ease-out
      hover:border-yellow-400/60
      hover:text-white
      active:scale-[0.98]
      disabled:opacity-40 disabled:cursor-not-allowed
    `}
    >
      <span
        className={`
        absolute inset-0 rounded-lg opacity-0
        bg-gradient-to-r from-yellow-400/10 via-yellow-300/5 to-yellow-400/10
        transition-opacity duration-300
        group-hover:opacity-100
      `}
      />

      <Download
        size={16}
        className={`
        relative transition-transform duration-200
        ${isExporting ? "animate-pulse" : "group-hover:-translate-y-0.5"}
      `}
      />

      <span className="relative tracking-wide">
        {isExporting ? "Building Archive…" : "Export 3D Model"}
      </span>
    </button>
  );
}

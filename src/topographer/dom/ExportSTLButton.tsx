import { useTopographerStore } from "@/store/useTopographerStore";
import {
  exportToSTL,
  buildTerrainSolid,
  buildRouteSolid,
  rescaleGeometriesToPrintSize,
} from "@/lib/exportSTL";
import { Download } from "lucide-react";
import { toast } from "react-hot-toast";
import { useState } from "react";

/** Longest base dimension in millimetres for the printed model (150 mm = 15 cm). */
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
    const toastId = toast.loading("Building STL solid…");

    // Allow the loading toast to render before heavy computation
    await new Promise((r) => setTimeout(r, 50));

    try {
      const geos = [];

      // ── 1. Full closed terrain solid ──────────────────────────────────────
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
      geos.push(terrainGeo);

      // ── 2. Route ribbon solid (if available) ──────────────────────────────
      if (routePath && routePath.length >= 2) {
        const routeGeo = buildRouteSolid({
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
        if (routeGeo) geos.push(routeGeo);
      }

      // ── 3. Map Features (Buildings, Water) ────────────────────────────────
      // Clone them so we don't mutate the scene objects during rescaling
      Object.values(mapGeometries).forEach((geo) => {
        geos.push(geo.clone());
      });

      // ── 4. Rescale ALL geometries uniformly so the longest base = 15 cm ──
      //       STL units are millimetres, so target = 150 mm.
      rescaleGeometriesToPrintSize(
        geos,
        metadata.dimensions.width,
        metadata.dimensions.height,
        visualScale,
        PRINT_TARGET_MM,
      );

      const trackName = metadata.name?.replace(/[^a-z0-9]/gi, "_") ?? "terrain";

      exportToSTL(geos, `${trackName}.stl`);

      // Dispose temporary geometries (clones and generated solids)
      geos.forEach((g) => g.dispose());

      toast.success("STL exported (15 cm base)", { id: toastId });
    } catch (e) {
      console.error(e);
      toast.error("Export failed. Check console for details.", { id: toastId });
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
          ? "Export terrain + route + features as a printable STL solid (15 cm longest side)"
          : "Waiting for terrain to finish loading…"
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
      {isExporting ? "Building solid…" : "Export STL"}
    </button>
  );
}

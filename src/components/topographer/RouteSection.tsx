import { useTopographerStore } from "@/features/topographer/store/useTopographerStore";
import { useRoutePath } from "@/hooks/useGeometryBackend";
import { useEffect } from "react";

export function RouteSection() {
  const { trackId, loadingPhase, setRoutePath } = useTopographerStore();
  const { data } = useRoutePath(trackId, { enabled: loadingPhase === "ROUTE" });

  useEffect(() => {
    if (data && loadingPhase === "ROUTE") {
      setRoutePath(data.path);
    }
  }, [data, loadingPhase, setRoutePath]);

  return (
    <div className="flex justify-between items-center text-[10px] font-mono">
      <span className="text-white/40 uppercase">Route Path</span>
      <span
        className={
          loadingPhase === "MAP" || loadingPhase === "COMPLETE"
            ? "text-green-400"
            : loadingPhase === "ROUTE"
              ? "text-brand"
              : "text-white/20"
        }
      >
        {loadingPhase === "MAP" || loadingPhase === "COMPLETE"
          ? "READY"
          : loadingPhase === "ROUTE"
            ? "CALCULATING"
            : "PENDING"}
      </span>
    </div>
  );
}

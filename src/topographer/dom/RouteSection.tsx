import { useTopographerStore } from "@/store/useTopographerStore";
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

  return null;
}

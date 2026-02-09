import * as THREE from "three";
import { useRouteGeometry } from "@/hooks/useGeometryBackend";
import { useTopographerStore } from "@/features/topographer/store/useTopographerStore";
import { useEffect } from "react";

export function RouteSection() {
  const trackId = useTopographerStore((s) => s.trackId);
  const setRoute = useTopographerStore((s) => s.setRoute);

  const { data } = useRouteGeometry(trackId, 128, {
    enabled: !!trackId,
  });

  useEffect(() => {
    if (!data) return;

    const geo = new THREE.BufferGeometry();
    geo.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(data.vertices, 3),
    );
    geo.setIndex(data.indices);
    geo.computeVertexNormals();

    setRoute(geo);
  }, [data]);

  return (
    <div className="space-y-2">
      <h3 className="text-xs font-bold uppercase text-white/40">Route</h3>
      <div className="text-xs text-white/60">
        {data ? `${data.triangleCount} triangles` : "Loading..."}
      </div>
    </div>
  );
}

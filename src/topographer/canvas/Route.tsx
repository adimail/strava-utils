import { useTopographerStore } from "@/store/useTopographerStore";
import { useMemo, useState, useEffect, useRef } from "react";
import * as THREE from "three";
import { ANIMATION_CONFIG, ROUTE_STYLE } from "@/lib/constants";

export function TopographerRoute() {
  const {
    trackId,
    routePath,
    elevationData,
    metadata,
    settings,
    loadingPhase,
    setLoadingPhase,
    visualScale,
  } = useTopographerStore();
  const [drawProgress, setDrawProgress] = useState(0);
  const animationFinishedRef = useRef(false);

  useEffect(() => {
    animationFinishedRef.current = false;
    setDrawProgress(0);
  }, [trackId]);

  useEffect(() => {
    if (
      loadingPhase === "ROUTE" &&
      routePath &&
      !animationFinishedRef.current
    ) {
      let start: number | null = null;
      const duration = ANIMATION_CONFIG.routeDuration;
      const animate = (time: number) => {
        if (!start) start = time;
        const progress = Math.min((time - start) / duration, 1);
        setDrawProgress(progress);
        if (progress < 1) {
          requestAnimationFrame(animate);
        } else {
          animationFinishedRef.current = true;
          setLoadingPhase("MAP");
        }
      };
      requestAnimationFrame(animate);
    }
  }, [loadingPhase, routePath, setLoadingPhase, trackId]);

  const geometry = useMemo(() => {
    if (!routePath || !elevationData || !metadata || loadingPhase === "TERRAIN")
      return null;

    const { width, height } = metadata.dimensions;
    const { resolution, verticalExaggeration, routeWidth, routeHeight } =
      settings;
    const minElevation = metadata.stats.minEle;

    const currentLimit = Math.max(
      2,
      Math.floor(routePath.length * drawProgress),
    );
    const activePath = animationFinishedRef.current
      ? routePath
      : routePath.slice(0, currentLimit);

    const points3D = activePath.map((p) => {
      const gridX = ((p.x + width / 2) / width) * (resolution - 1);
      const gridY = ((height / 2 - p.y) / height) * (resolution - 1);
      const x0 = Math.floor(gridX);
      const x1 = Math.min(x0 + 1, resolution - 1);
      const y0 = Math.floor(gridY);
      const y1 = Math.min(y0 + 1, resolution - 1);
      const tx = gridX - x0;
      const ty = gridY - y0;
      const h00 = elevationData[y0 * resolution + x0] || minElevation;
      const h10 = elevationData[y0 * resolution + x1] || minElevation;
      const h01 = elevationData[y1 * resolution + x0] || minElevation;
      const h11 = elevationData[y1 * resolution + x1] || minElevation;
      const rawH =
        (1 - tx) * (1 - ty) * h00 +
        tx * (1 - ty) * h10 +
        (1 - tx) * ty * h01 +
        tx * ty * h11;
      const y =
        (minElevation + (rawH - minElevation) * verticalExaggeration) *
        visualScale;
      return new THREE.Vector3(p.x * visualScale, y + 0.5, -p.y * visualScale);
    });

    if (points3D.length < 2) return null;

    const curve = new THREE.CatmullRomCurve3(
      points3D,
      false,
      "centripetal",
      0.5,
    );
    const divisions = Math.max(points3D.length * 2, 200);
    const pathPoints = curve.getSpacedPoints(divisions);

    const vertices: number[] = [];
    const indices: number[] = [];
    const UP = new THREE.Vector3(0, 1, 0);

    for (let i = 0; i <= divisions; i++) {
      const p = pathPoints[i];
      const tangent = curve.getTangentAt(i / divisions).normalize();
      const side = new THREE.Vector3().crossVectors(tangent, UP).normalize();
      const halfWidth = routeWidth / 2;
      const vLB = p.clone().sub(side.clone().multiplyScalar(halfWidth));
      const vRB = p.clone().add(side.clone().multiplyScalar(halfWidth));
      const vLT = vLB.clone().add(new THREE.Vector3(0, routeHeight, 0));
      const vRT = vRB.clone().add(new THREE.Vector3(0, routeHeight, 0));
      vertices.push(
        vLB.x,
        vLB.y,
        vLB.z,
        vRB.x,
        vRB.y,
        vRB.z,
        vLT.x,
        vLT.y,
        vLT.z,
        vRT.x,
        vRT.y,
        vRT.z,
      );
    }

    for (let i = 0; i < divisions; i++) {
      const c = i * 4;
      const n = (i + 1) * 4;
      indices.push(
        c + 2,
        c + 3,
        n + 2,
        c + 3,
        n + 3,
        n + 2,
        c + 0,
        n + 0,
        c + 1,
        c + 1,
        n + 0,
        n + 1,
        c + 0,
        c + 2,
        n + 0,
        c + 2,
        n + 2,
        n + 0,
        c + 1,
        n + 1,
        c + 3,
        c + 3,
        n + 1,
        n + 3,
      );
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }, [
    routePath,
    elevationData,
    metadata,
    settings,
    loadingPhase,
    drawProgress,
    visualScale,
  ]);

  if (!geometry) return null;

  return (
    <mesh geometry={geometry} castShadow>
      <meshStandardMaterial
        color={ROUTE_STYLE.color}
        emissive={ROUTE_STYLE.emissive}
        emissiveIntensity={ROUTE_STYLE.emissiveIntensity}
        roughness={ROUTE_STYLE.roughness}
        metalness={ROUTE_STYLE.metalness}
        side={THREE.DoubleSide}
      />
    </mesh>
  );
}

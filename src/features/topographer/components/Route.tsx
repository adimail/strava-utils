import { useTopographerStore } from "../store/useTopographerStore";
import { useMemo } from "react";
import * as THREE from "three";

export function TopographerRoute() {
  const { routePath, elevationData, metadata, settings } =
    useTopographerStore();

  const geometry = useMemo(() => {
    if (!routePath || !elevationData || !metadata) return null;

    const { width, height } = metadata.dimensions;
    const { resolution, verticalExaggeration, routeWidth, routeHeight } =
      settings;
    const minElevation = metadata.stats.minEle;

    // 1. Drape 2D path onto 3D Terrain
    const points3D = routePath.map((p) => {
      // Convert metric X/Y to Grid Coordinates
      // Backend coords: X is East, Y is North (relative to center)
      // Grid origin is Top-Left (North-West)

      // Map X (-width/2 to width/2) to (0 to resolution-1)
      const gridX = ((p.x + width / 2) / width) * (resolution - 1);

      // Map Y (height/2 to -height/2) to (0 to resolution-1)
      // Note: Backend Y is North (+), Grid row 0 is North
      const gridY = ((height / 2 - p.y) / height) * (resolution - 1);

      // Bilinear Sample
      const x0 = Math.floor(gridX);
      const x1 = Math.min(x0 + 1, resolution - 1);
      const y0 = Math.floor(gridY);
      const y1 = Math.min(y0 + 1, resolution - 1);

      const tx = gridX - x0;
      const ty = gridY - y0;

      // Check bounds
      if (x0 < 0 || x0 >= resolution || y0 < 0 || y0 >= resolution) {
        return new THREE.Vector3(p.x, minElevation, -p.y);
      }

      const h00 = elevationData[y0 * resolution + x0] || minElevation;
      const h10 = elevationData[y0 * resolution + x1] || minElevation;
      const h01 = elevationData[y1 * resolution + x0] || minElevation;
      const h11 = elevationData[y1 * resolution + x1] || minElevation;

      const rawH =
        (1 - tx) * (1 - ty) * h00 +
        tx * (1 - ty) * h10 +
        (1 - tx) * ty * h01 +
        tx * ty * h11;

      const y = minElevation + (rawH - minElevation) * verticalExaggeration;

      // Lift slightly to avoid z-fighting
      return new THREE.Vector3(p.x, y + 0.5, -p.y);
    });

    if (points3D.length < 2) return null;

    // 2. Create Extruded Geometry
    const curve = new THREE.CatmullRomCurve3(
      points3D,
      false,
      "centripetal",
      0.5,
    );
    const divisions = Math.max(points3D.length * 4, 200);
    const path = curve.getSpacedPoints(divisions);

    const vertices: number[] = [];
    const indices: number[] = [];
    const UP = new THREE.Vector3(0, 1, 0);

    for (let i = 0; i <= divisions; i++) {
      const p = path[i];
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
      indices.push(c + 2, c + 3, n + 2, c + 3, n + 3, n + 2); // Top
      indices.push(c + 0, n + 0, c + 1, c + 1, n + 0, n + 1); // Bottom
      indices.push(c + 0, c + 2, n + 0, c + 2, n + 2, n + 0); // Left
      indices.push(c + 1, n + 1, c + 3, c + 3, n + 1, n + 3); // Right
    }

    // Caps
    indices.push(0, 1, 2, 1, 3, 2);
    const last = divisions * 4;
    indices.push(last + 0, last + 2, last + 1, last + 1, last + 2, last + 3);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();

    return geo;
  }, [routePath, elevationData, metadata, settings]);

  if (!geometry) return null;

  return (
    <mesh geometry={geometry} castShadow>
      <meshStandardMaterial
        color={0xfde047}
        emissive={0xca8a04}
        emissiveIntensity={0.5}
        roughness={0.4}
        metalness={0.6}
        side={THREE.DoubleSide}
      />
    </mesh>
  );
}

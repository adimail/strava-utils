import * as THREE from "three";
import { useMapFeatures } from "@/hooks/useGeometryBackend";
import { useTopographerStore } from "@/store/useTopographerStore";
import { useEffect } from "react";

export function MapSection() {
  const {
    trackId,
    loadingPhase,
    setMapLayer,
    visualScale,
    settings,
    metadata,
    elevationData,
  } = useTopographerStore();

  const { data } = useMapFeatures(trackId, {
    enabled: loadingPhase === "MAP" || loadingPhase === "COMPLETE",
    layers: ["water", "buildings"],
  });

  useEffect(() => {
    if (
      data &&
      metadata &&
      elevationData &&
      (loadingPhase === "MAP" || loadingPhase === "COMPLETE")
    ) {
      const { width, height } = metadata.dimensions;
      const {
        resolution,
        verticalExaggeration: vExag,
        exaggeration: baseExag,
      } = settings;
      const minEle = metadata.stats.minEle;

      const gridCellSize = Math.min(width, height) / resolution;

      const sampleEle = (px: number, py: number) => {
        const gridX = ((px + width / 2) / width) * (resolution - 1);
        const gridY = ((height / 2 - py) / height) * (resolution - 1);
        const x0 = Math.max(0, Math.min(resolution - 1, Math.floor(gridX)));
        const x1 = Math.max(0, Math.min(resolution - 1, x0 + 1));
        const y0 = Math.max(0, Math.min(resolution - 1, Math.floor(gridY)));
        const y1 = Math.max(0, Math.min(resolution - 1, y0 + 1));
        const tx = gridX - x0,
          ty = gridY - y0;
        const h00 = elevationData[y0 * resolution + x0] || minEle;
        const h10 = elevationData[y0 * resolution + x1] || minEle;
        const h01 = elevationData[y1 * resolution + x0] || minEle;
        const h11 = elevationData[y1 * resolution + x1] || minEle;
        return (
          (1 - tx) * (1 - ty) * h00 +
          tx * (1 - ty) * h10 +
          (1 - tx) * ty * h01 +
          tx * ty * h11
        );
      };

      const densifyPolyline = (points: number[]) => {
        if (points.length < 4) return points;
        const result: number[] = [points[0], points[1]];

        for (let i = 2; i < points.length; i += 2) {
          const px = points[i - 2],
            py = points[i - 1];
          const cx = points[i],
            cy = points[i + 1];
          const dist = Math.hypot(cx - px, cy - py);

          if (dist > gridCellSize) {
            const steps = Math.ceil(dist / gridCellSize);
            for (let j = 1; j < steps; j++) {
              const t = j / steps;
              result.push(px + (cx - px) * t, py + (cy - py) * t);
            }
          }
          result.push(cx, cy);
        }
        return result;
      };

      const subdivideTriangle = (
        p1: THREE.Vector2,
        p2: THREE.Vector2,
        p3: THREE.Vector2,
        depth: number,
      ): THREE.Vector2[] => {
        if (depth <= 0) return [p1, p2, p3];

        const d12 = p1.distanceTo(p2);
        const d23 = p2.distanceTo(p3);
        const d31 = p3.distanceTo(p1);

        if (d12 < gridCellSize && d23 < gridCellSize && d31 < gridCellSize) {
          return [p1, p2, p3];
        }

        const m12 = p1.clone().add(p2).multiplyScalar(0.5);
        const m23 = p2.clone().add(p3).multiplyScalar(0.5);
        const m31 = p3.clone().add(p1).multiplyScalar(0.5);

        return [
          ...subdivideTriangle(p1, m12, m31, depth - 1),
          ...subdivideTriangle(m12, p2, m23, depth - 1),
          ...subdivideTriangle(m12, m23, m31, depth - 1),
          ...subdivideTriangle(m31, m23, p3, depth - 1),
        ];
      };

      const cleanRing = (ring: number[]) => {
        const pts: THREE.Vector2[] = [];
        for (let i = 0; i < ring.length; i += 2) {
          pts.push(new THREE.Vector2(ring[i], ring[i + 1]));
        }
        if (pts.length > 1 && pts[0].distanceTo(pts[pts.length - 1]) < 0.001) {
          pts.pop();
        }
        return pts;
      };

      Object.entries(data).forEach(([key, layerData]: [string, any]) => {
        if (!layerData) return;

        let layerHeight = 0;
        let isBuilding = false;

        if (key === "buildings") {
          layerHeight = settings.buildingsHeight;
          isBuilding = true;
        }
        if (key === "water") layerHeight = settings.waterHeight;

        const vertices: number[] = [];
        const indices: number[] = [];
        let vOffset = 0;

        if (layerData.polygons) {
          for (const poly of layerData.polygons) {
            if (!poly || poly.length === 0) continue;

            const denseContourArr = densifyPolyline(poly[0]);
            const contour = cleanRing(denseContourArr);
            const holes = poly
              .slice(1)
              .map((h: number[]) => cleanRing(densifyPolyline(h)));

            if (contour.length < 3) continue;

            let coarseFaces: number[][] = [];
            try {
              coarseFaces = THREE.ShapeUtils.triangulateShape(contour, holes);
            } catch (e) {
              continue;
            }

            const meshVertices: THREE.Vector2[] = [];

            const allContourPts = [...contour];
            for (const h of holes) allContourPts.push(...h);

            let maxDrapedY = -Infinity;
            if (isBuilding) {
              for (const pt of allContourPts) {
                const ele = sampleEle(pt.x, pt.y);
                const dy = (baseExag + (ele - minEle) * vExag) * visualScale;
                if (dy > maxDrapedY) maxDrapedY = dy;
              }
            }
            const roofY = maxDrapedY + layerHeight * visualScale;

            const polyBaseIdx = vOffset / 3;

            for (const face of coarseFaces) {
              const pA = allContourPts[face[0]];
              const pB = allContourPts[face[1]];
              const pC = allContourPts[face[2]];

              const subTris = subdivideTriangle(pA, pB, pC, 3);

              for (const v of subTris) {
                meshVertices.push(v);
              }
            }

            for (let i = 0; i < meshVertices.length; i++) {
              const pt = meshVertices[i];
              const ele = sampleEle(pt.x, pt.y);
              const drapedY = (baseExag + (ele - minEle) * vExag) * visualScale;

              vertices.push(pt.x * visualScale, drapedY, -pt.y * visualScale);

              const topY = isBuilding
                ? roofY
                : drapedY + layerHeight * visualScale;
              vertices.push(pt.x * visualScale, topY, -pt.y * visualScale);
            }

            for (let i = 0; i < meshVertices.length; i += 3) {
              const a = polyBaseIdx + i * 2;
              const b = polyBaseIdx + (i + 1) * 2;
              const c = polyBaseIdx + (i + 2) * 2;

              indices.push(a, c, b);

              indices.push(a + 1, b + 1, c + 1);
            }

            vOffset += meshVertices.length * 6;

            const wallBaseIdx = vOffset / 3;
            let currentWallVIdx = 0;
            const rings = [contour, ...holes];

            for (const ring of rings) {
              const ringLen = ring.length;
              for (let i = 0; i < ringLen; i++) {
                const p = ring[i];
                const ele = sampleEle(p.x, p.y);
                const drapedY =
                  (baseExag + (ele - minEle) * vExag) * visualScale;
                const topY = isBuilding
                  ? roofY
                  : drapedY + layerHeight * visualScale;

                vertices.push(p.x * visualScale, drapedY, -p.y * visualScale);
                vertices.push(p.x * visualScale, topY, -p.y * visualScale);
              }

              for (let i = 0; i < ringLen; i++) {
                const curr = wallBaseIdx + currentWallVIdx + i * 2;
                const next =
                  wallBaseIdx + currentWallVIdx + ((i + 1) % ringLen) * 2;

                indices.push(curr, next, next + 1);
                indices.push(curr, next + 1, curr + 1);
              }
              currentWallVIdx += ringLen * 2;
            }
            vOffset += currentWallVIdx * 3;
          }
        }

        if (vertices.length > 0) {
          const geo = new THREE.BufferGeometry();
          geo.setAttribute(
            "position",
            new THREE.Float32BufferAttribute(vertices, 3),
          );
          geo.setIndex(indices);
          geo.computeVertexNormals();
          setMapLayer(key, geo);
        }
      });
    }
  }, [
    data,
    loadingPhase,
    setMapLayer,
    visualScale,
    settings.exaggeration,
    settings.verticalExaggeration,
    settings.buildingsHeight,
    settings.waterHeight,
    metadata,
    elevationData,
    settings.resolution,
  ]);

  return null;
}

import { useQuery } from "@tanstack/react-query";
import { useAppStore } from "@/store/useAppStore";
import { fetchVectorTile, latLngToTile, tileLocalToGeo } from "@/api/tiles";
import * as THREE from "three";

interface MapLabel {
  text: string;
  position: { x: number; y: number; z: number };
  type: "road" | "place" | "poi";
}

export function useMapData() {
  const {
    bbox,
    projection,
    elevationGrid,
    isTerrainReady,
    setMapGeometries,
    setMapLabels,
    minElevation,
    settings,
  } = useAppStore();

  return useQuery({
    queryKey: [
      "map-streaming",
      bbox?.minLat,
      isTerrainReady,
      elevationGrid?.completedChunks,
      settings.verticalExaggeration,
    ],
    enabled: !!bbox && !!projection && !!elevationGrid && isTerrainReady,
    queryFn: async () => {
      const zoom = 15;
      const tStart = latLngToTile(bbox!.maxLat, bbox!.minLon, zoom);
      const tEnd = latLngToTile(bbox!.minLat, bbox!.maxLon, zoom);

      const roadPoints: number[] = [];
      const waterPoints: number[] = [];
      const landusePoints: number[] = [];
      const buildingPoints: number[] = [];
      const poiPoints: number[] = [];
      const labels: MapLabel[] = [];

      const topLeft = projection!.toCartesian({
        lat: bbox!.maxLat,
        lon: bbox!.minLon,
      });
      const topRight = projection!.toCartesian({
        lat: bbox!.maxLat,
        lon: bbox!.maxLon,
      });
      const bottomLeft = projection!.toCartesian({
        lat: bbox!.minLat,
        lon: bbox!.minLon,
      });

      const widthMeters = Math.abs(topRight.x - topLeft.x);
      const heightMeters = Math.abs(bottomLeft.y - topLeft.y);
      const gridOriginX = topLeft.x;
      const gridOriginZ = -topLeft.y;

      const bounds = {
        minX: gridOriginX,
        maxX: gridOriginX + widthMeters,
        minZ: gridOriginZ,
        maxZ: gridOriginZ + heightMeters,
      };

      const res = elevationGrid!.resolution;
      const stepX = widthMeters / (res - 1);
      const stepZ = heightMeters / (res - 1);

      function drape(geo: { lat: number; lon: number }, offset: number) {
        const cart = projection!.toCartesian(geo);
        let sceneX = cart.x;
        let sceneZ = -cart.y;

        sceneX = Math.max(bounds.minX, Math.min(bounds.maxX, sceneX));
        sceneZ = Math.max(bounds.minZ, Math.min(bounds.maxZ, sceneZ));

        const gridX = (sceneX - gridOriginX) / stepX;
        const gridZ = (sceneZ - gridOriginZ) / stepZ;

        const col0 = Math.max(0, Math.min(res - 2, Math.floor(gridX)));
        const row0 = Math.max(0, Math.min(res - 2, Math.floor(gridZ)));
        const col1 = col0 + 1;
        const row1 = row0 + 1;

        const tx = gridX - col0;
        const ty = gridZ - row0;

        const h00 = elevationGrid!.data[row0 * res + col0];
        const h10 = elevationGrid!.data[row0 * res + col1];
        const h01 = elevationGrid!.data[row1 * res + col0];
        const h11 = elevationGrid!.data[row1 * res + col1];

        const rawH =
          (1 - tx) * (1 - ty) * h00 +
          tx * (1 - ty) * h10 +
          (1 - tx) * ty * h01 +
          tx * ty * h11;

        const h =
          minElevation + (rawH - minElevation) * settings.verticalExaggeration;

        return { x: sceneX, y: h + offset, z: sceneZ };
      }

      function isPointInside(geo: { lat: number; lon: number }) {
        const cart = projection!.toCartesian(geo);
        const x = cart.x;
        const z = -cart.y;
        return (
          x >= bounds.minX &&
          x <= bounds.maxX &&
          z >= bounds.minZ &&
          z <= bounds.maxZ
        );
      }

      function isSegmentVisible(
        p1: { lat: number; lon: number },
        p2: { lat: number; lon: number },
      ) {
        const c1 = projection!.toCartesian(p1);
        const c2 = projection!.toCartesian(p2);
        const x1 = c1.x;
        const z1 = -c1.y;
        const x2 = c2.x;
        const z2 = -c2.y;

        if (x1 < bounds.minX && x2 < bounds.minX) return false;
        if (x1 > bounds.maxX && x2 > bounds.maxX) return false;
        if (z1 < bounds.minZ && z2 < bounds.minZ) return false;
        if (z1 > bounds.maxZ && z2 > bounds.maxZ) return false;

        return true;
      }

      for (let x = tStart.x; x <= tEnd.x; x++) {
        for (let y = tStart.y; y <= tEnd.y; y++) {
          try {
            const tile = await fetchVectorTile(zoom, x, y);

            const processLayer = (
              layerName: string,
              targetArr: number[],
              offset: number,
              labelType: "road" | "place" | "poi" | null = null,
            ) => {
              const layer = tile.layers[layerName];
              if (!layer) return;

              for (let i = 0; i < layer.length; i++) {
                const feature = layer.feature(i);
                const geom = feature.loadGeometry();
                const props = feature.properties;

                if (labelType && props.name && geom.length > 0) {
                  const firstRing = geom[0];
                  const midIdx = Math.floor(firstRing.length / 2);
                  const midGeo = tileLocalToGeo(
                    x,
                    y,
                    firstRing[midIdx].x,
                    firstRing[midIdx].y,
                    zoom,
                  );
                  if (isPointInside(midGeo)) {
                    const pos = drape(midGeo, offset + 5);
                    labels.push({
                      text: String(props.name),
                      position: pos,
                      type: labelType,
                    });
                  }
                }

                geom.forEach((ring: any) => {
                  for (let p = 0; p < ring.length - 1; p++) {
                    const p1Geo = tileLocalToGeo(
                      x,
                      y,
                      ring[p].x,
                      ring[p].y,
                      zoom,
                    );
                    const p2Geo = tileLocalToGeo(
                      x,
                      y,
                      ring[p + 1].x,
                      ring[p + 1].y,
                      zoom,
                    );

                    if (!isSegmentVisible(p1Geo, p2Geo)) continue;

                    const p1Scene = drape(p1Geo, offset);
                    const p2Scene = drape(p2Geo, offset);
                    targetArr.push(p1Scene.x, p1Scene.y, p1Scene.z);
                    targetArr.push(p2Scene.x, p2Scene.y, p2Scene.z);
                  }
                });
              }
            };

            processLayer("transportation", roadPoints, 1.5, "road");
            processLayer("water", waterPoints, 0.8);
            processLayer("landuse", landusePoints, 0.5);
            processLayer("buildings", buildingPoints, 3.0);
            processLayer("pois", poiPoints, 5.0, "poi");
          } catch (e) {
            // expected
          }
        }
      }

      const createBufferGeo = (points: number[]) => {
        const geo = new THREE.BufferGeometry();
        if (points.length > 0) {
          geo.setAttribute(
            "position",
            new THREE.Float32BufferAttribute(points, 3),
          );
        }
        return geo;
      };

      setMapGeometries({
        roads: createBufferGeo(roadPoints),
        water: createBufferGeo(waterPoints),
        landuse: createBufferGeo(landusePoints),
        buildings: createBufferGeo(buildingPoints),
        pois: createBufferGeo(poiPoints),
      });
      setMapLabels(labels);
      return true;
    },
    staleTime: Infinity,
  });
}

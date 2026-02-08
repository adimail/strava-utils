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
    ],
    enabled: !!bbox && !!projection && !!elevationGrid && isTerrainReady,
    queryFn: async () => {
      const zoom = 15;
      const tStart = latLngToTile(bbox!.maxLat, bbox!.minLon, zoom);
      const tEnd = latLngToTile(bbox!.minLat, bbox!.maxLon, zoom);

      const layersData: Record<
        string,
        { points: number[]; rawElevations: number[]; featureOffsets: number[] }
      > = {
        roads: { points: [], rawElevations: [], featureOffsets: [] },
        water: { points: [], rawElevations: [], featureOffsets: [] },
        landuse: { points: [], rawElevations: [], featureOffsets: [] },
        buildings: { points: [], rawElevations: [], featureOffsets: [] },
        pois: { points: [], rawElevations: [], featureOffsets: [] },
      };
      const labels: MapLabel[] = [];

      const res = elevationGrid!.resolution;
      const widthMeters =
        projection!.toCartesian({ lat: bbox!.maxLat, lon: bbox!.maxLon }).x -
        projection!.toCartesian({ lat: bbox!.maxLat, lon: bbox!.minLon }).x;
      const heightMeters =
        projection!.toCartesian({ lat: bbox!.maxLat, lon: bbox!.minLon }).y -
        projection!.toCartesian({ lat: bbox!.minLat, lon: bbox!.minLon }).y;
      const gridOriginX = projection!.toCartesian({
        lat: bbox!.maxLat,
        lon: bbox!.minLon,
      }).x;
      const gridOriginZ = -projection!.toCartesian({
        lat: bbox!.maxLat,
        lon: bbox!.minLon,
      }).y;
      const stepX = widthMeters / (res - 1);
      const stepZ = heightMeters / (res - 1);

      function drape(geo: { lat: number; lon: number }, offset: number) {
        const cart = projection!.toCartesian(geo);
        const sceneX = cart.x;
        const sceneZ = -cart.y;

        const gridX = (sceneX - gridOriginX) / stepX;
        const gridZ = (sceneZ - gridOriginZ) / stepZ;

        const col0 = Math.floor(gridX);
        const row0 = Math.floor(gridZ);

        if (col0 < 0 || col0 >= res - 1 || row0 < 0 || row0 >= res - 1) {
          const rawH = minElevation;
          const y =
            minElevation +
            (rawH - minElevation) * settings.verticalExaggeration;
          return { x: sceneX, y: y + offset, z: sceneZ, rawH };
        }

        const tx = gridX - col0;
        const ty = gridZ - row0;

        const h00 = elevationGrid!.data[row0 * res + col0];
        const h10 = elevationGrid!.data[row0 * res + col0 + 1];
        const h01 = elevationGrid!.data[(row0 + 1) * res + col0];
        const h11 = elevationGrid!.data[(row0 + 1) * res + col0 + 1];

        const rawH =
          (1 - tx) * (1 - ty) * h00 +
          tx * (1 - ty) * h10 +
          (1 - tx) * ty * h01 +
          tx * ty * h11;
        const y =
          minElevation +
          (rawH - minElevation) * settings.verticalExaggeration +
          offset;

        return { x: sceneX, y, z: sceneZ, rawH };
      }

      for (let x = tStart.x; x <= tEnd.x; x++) {
        for (let y = tStart.y; y <= tEnd.y; y++) {
          try {
            const tile = await fetchVectorTile(zoom, x, y);

            const processLayer = (
              layerName: string,
              targetData: {
                points: number[];
                rawElevations: number[];
                featureOffsets: number[];
              },
              offset: number,
              labelType: "road" | "place" | "poi" | null = null,
            ) => {
              const layer = tile.layers[layerName];
              if (!layer) return;

              for (let i = 0; i < layer.length; i++) {
                const feature = layer.feature(i);
                const geom = feature.loadGeometry();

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

                    const p1Scene = drape(p1Geo, offset);
                    const p2Scene = drape(p2Geo, offset);

                    targetData.points.push(p1Scene.x, p1Scene.y, p1Scene.z);
                    targetData.rawElevations.push(p1Scene.rawH);
                    targetData.featureOffsets.push(offset);

                    targetData.points.push(p2Scene.x, p2Scene.y, p2Scene.z);
                    targetData.rawElevations.push(p2Scene.rawH);
                    targetData.featureOffsets.push(offset);
                  }
                });
              }
            };
            processLayer("transportation", layersData.roads, 1.5, "road");
            processLayer("water", layersData.water, 0.8);
            processLayer("landuse", layersData.landuse, 0.5);
            processLayer("buildings", layersData.buildings, 3.0);
            processLayer("pois", layersData.pois, 5.0, "poi");
          } catch (e) {
            // expected
          }
        }
      }

      const createBufferGeo = (data: {
        points: number[];
        rawElevations: number[];
        featureOffsets: number[];
      }) => {
        const geo = new THREE.BufferGeometry();
        if (data.points.length > 0) {
          geo.setAttribute(
            "position",
            new THREE.Float32BufferAttribute(data.points, 3),
          );
          geo.setAttribute(
            "rawElevation",
            new THREE.Float32BufferAttribute(data.rawElevations, 1),
          );
          geo.setAttribute(
            "featureOffset",
            new THREE.Float32BufferAttribute(data.featureOffsets, 1),
          );
        }
        return geo;
      };

      setMapGeometries({
        roads: createBufferGeo(layersData.roads),
        water: createBufferGeo(layersData.water),
        landuse: createBufferGeo(layersData.landuse),
        buildings: createBufferGeo(layersData.buildings),
        pois: createBufferGeo(layersData.pois),
      });
      setMapLabels(labels);
      return true;
    },
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });
}

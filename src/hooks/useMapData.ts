import { useQuery } from '@tanstack/react-query';
import { useAppStore } from '@/store/useAppStore';
import { fetchVectorTile, latLngToTile, tileLocalToGeo } from '@/api/tiles';
import * as THREE from 'three';

interface MapLabel {
  text: string;
  position: { x: number; y: number; z: number };
  type: 'road' | 'place' | 'poi';
}

export function useMapData() {
  const { bbox, projection, elevationGrid, isTerrainReady, setMapGeometries, setMapLabels } = useAppStore();

  return useQuery({
    queryKey: ['map-streaming', bbox?.minLat, isTerrainReady],
    enabled: !!bbox && !!projection && !!elevationGrid && isTerrainReady,
    queryFn: async () => {
      const zoom = 15; // Higher zoom = more detail
      const tStart = latLngToTile(bbox.maxLat, bbox.minLon, zoom);
      const tEnd = latLngToTile(bbox.minLat, bbox.maxLon, zoom);

      const roadPoints: number[] = [];
      const waterPoints: number[] = [];
      const landusePoints: number[] = [];
      const buildingPoints: number[] = [];
      const poiPoints: number[] = [];
      const labels: MapLabel[] = [];

      for (let x = tStart.x; x <= tEnd.x; x++) {
        for (let y = tStart.y; y <= tEnd.y; y++) {
          try {
            const tile = await fetchVectorTile(zoom, x, y);
            
            const processLayer = (
              layerName: string, 
              targetArr: number[], 
              offset: number = 1.5,
              extractLabels: boolean = false
            ) => {
                const layer = tile.layers[layerName];
                if (!layer) return;

                for (let i = 0; i < layer.length; i++) {
                    const feature = layer.feature(i);
                    const geom = feature.loadGeometry();
                    const props = feature.properties;
                    
                    // Extract labels (road names, place names, etc.)
                    if (extractLabels && props.name && geom.length > 0) {
                        const firstRing = geom[0];
                        if (firstRing && firstRing.length > 0) {
                            // Use midpoint of feature for label
                            const midIdx = Math.floor(firstRing.length / 2);
                            const midPoint = firstRing[midIdx];
                            const midGeo = tileLocalToGeo(x, y, midPoint.x, midPoint.y, zoom);
                            
                            if (isInsideBBox(midGeo)) {
                                const pos = drape(midGeo, offset + 5);
                                labels.push({
                                    text: props.name,
                                    position: pos,
                                    type: layerName === 'transportation' ? 'road' : 
                                          layerName === 'pois' ? 'poi' : 'place'
                                });
                            }
                        }
                    }
                    
                    geom.forEach((ring: any) => {
                        for (let p = 0; p < ring.length - 1; p++) {
                            const p1Geo = tileLocalToGeo(x, y, ring[p].x, ring[p].y, zoom);
                            const p2Geo = tileLocalToGeo(x, y, ring[p+1].x, ring[p+1].y, zoom);
                            
                            if (!isInsideBBox(p1Geo) && !isInsideBBox(p2Geo)) return;

                            const p1Scene = drape(p1Geo, offset);
                            const p2Scene = drape(p2Geo, offset);

                            targetArr.push(p1Scene.x, p1Scene.y, p1Scene.z);
                            targetArr.push(p2Scene.x, p2Scene.y, p2Scene.z);
                        }
                    });
                }
            };

            processLayer('transportation', roadPoints, 2.0, true);
            processLayer('water', waterPoints, 1.2, false);
            processLayer('landuse', landusePoints, 1.0, false);
            processLayer('buildings', buildingPoints, 5.0, false);
            processLayer('pois', poiPoints, 10.0, true);

          } catch (e) {
            console.warn(`Failed to fetch tile ${zoom}/${x}/${y}:`, e);
          }
        }
      }

      function isInsideBBox(geo: {lat: number, lon: number}) {
          return geo.lat >= bbox!.minLat && geo.lat <= bbox!.maxLat && 
                 geo.lon >= bbox!.minLon && geo.lon <= bbox!.maxLon;
      }

      function drape(geo: {lat: number, lon: number}, offset: number) {
        const cart = projection!.toCartesian(geo);
        const latPct = 1 - (geo.lat - bbox!.minLat) / (bbox!.maxLat - bbox!.minLat);
        const lonPct = (geo.lon - bbox!.minLon) / (bbox!.maxLon - bbox!.minLon);
        const res = elevationGrid!.resolution;
        const row = Math.min(res - 1, Math.max(0, Math.floor(latPct * (res - 1))));
        const col = Math.min(res - 1, Math.max(0, Math.floor(lonPct * (res - 1))));
        const h = elevationGrid!.data[row * res + col] || 0;
        return { x: cart.x, y: h + offset, z: -cart.y };
      }

      const createBufferGeo = (points: number[]) => {
          const geo = new THREE.BufferGeometry();
          if (points.length > 0) {
              geo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
          }
          return geo;
      };

      setMapGeometries({ 
          roads: createBufferGeo(roadPoints), 
          water: createBufferGeo(waterPoints),
          landuse: createBufferGeo(landusePoints),
          buildings: createBufferGeo(buildingPoints),
          pois: createBufferGeo(poiPoints)
      });
      
      setMapLabels(labels);
      
      return true;
    },
    staleTime: Infinity
  });
}
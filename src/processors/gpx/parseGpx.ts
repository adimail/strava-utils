import { gpx } from "@tmcw/togeojson";

export interface ParsedTrack {
  points: { lat: number; lon: number; ele: number; time?: Date }[];
  name?: string;
  stats: {
    distanceKm: number;
    elevationGain: number;
    elevationLoss: number;
    minEle: number;
    maxEle: number;
    movingTimeSec: number;
    avgPace: string;
    hasTimeData: boolean;
  };
}

function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 6371008.8;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export async function parseGpx(rawXml: string): Promise<ParsedTrack> {
  const parser = new DOMParser();
  const xmlDoc = parser.parseFromString(rawXml, "text/xml");
  const geoJson = gpx(xmlDoc);

  const trackFeature = geoJson.features.find(f => 
    f.geometry && (f.geometry.type === "LineString" || f.geometry.type === "MultiLineString")
  );

  if (!trackFeature) throw new Error("No valid track found.");

  const trkpts = Array.from(xmlDoc.getElementsByTagName("trkpt"));
  
  let distanceMeters = 0;
  let elevationGain = 0;
  let elevationLoss = 0;
  let minEle = Infinity;
  let maxEle = -Infinity;
  let movingTimeSec = 0;
  let hasTimeData = false;

  const points = trkpts.map((node, i) => {
    const lat = parseFloat(node.getAttribute("lat") || "0");
    const lon = parseFloat(node.getAttribute("lon") || "0");
    const eleNode = node.getElementsByTagName("ele")[0];
    const timeNode = node.getElementsByTagName("time")[0];
    
    const ele = eleNode ? parseFloat(eleNode.textContent || "0") : 0;
    const time = timeNode ? new Date(timeNode.textContent || "") : undefined;

    if (time && !isNaN(time.getTime())) hasTimeData = true;

    if (i > 0) {
      const prevNode = trkpts[i-1];
      const prevLat = parseFloat(prevNode.getAttribute("lat") || "0");
      const prevLon = parseFloat(prevNode.getAttribute("lon") || "0");
      const prevEleNode = prevNode.getElementsByTagName("ele")[0];
      const prevEle = prevEleNode ? parseFloat(prevEleNode.textContent || "0") : 0;
      const prevTimeNode = prevNode.getElementsByTagName("time")[0];
      const prevTime = prevTimeNode ? new Date(prevTimeNode.textContent || "") : undefined;

      const horizontalDist = calculateDistance(prevLat, prevLon, lat, lon);
      const eleDiff = ele - prevEle;
      
      const dist3d = Math.sqrt(Math.pow(horizontalDist, 2) + Math.pow(eleDiff, 2));
      distanceMeters += dist3d;

      if (eleDiff > 0) elevationGain += eleDiff;
      else elevationLoss += Math.abs(eleDiff);

      if (time && prevTime) {
        const seconds = (time.getTime() - prevTime.getTime()) / 1000;
        if (seconds > 0 && seconds < 30) movingTimeSec += seconds;
      }
    }

    if (ele < minEle) minEle = ele;
    if (ele > maxEle) maxEle = ele;

    return { lat, lon, ele, time };
  });

  const distKm = distanceMeters / 1000;
  let avgPace = "--:--";
  
  if (hasTimeData && distKm > 0) {
    const totalMinutes = movingTimeSec / 60;
    const pacePerKm = totalMinutes / distKm;
    const pMins = Math.floor(pacePerKm);
    const pSecs = Math.round((pacePerKm - pMins) * 60);
    avgPace = `${pMins}:${pSecs.toString().padStart(2, '0')}`;
  }

  return {
    points,
    name: trackFeature.properties?.name || "Untitled Track",
    stats: {
      distanceKm: distKm,
      elevationGain,
      elevationLoss,
      minEle,
      maxEle,
      movingTimeSec,
      avgPace,
      hasTimeData
    }
  };
}

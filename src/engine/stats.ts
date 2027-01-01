import { haversine } from "./geo";
import type { Series, Stats, Track } from "./types";

const segmentEnd = (t: Track, s: number) => t.segments[s + 1] ?? t.lat.length;

/** Fill NaN gaps by interpolating between the nearest known values. */
function fillGaps(src: Float32Array): Float32Array {
  const out = Float32Array.from(src);
  let prev = -1;
  for (let i = 0; i < out.length; i++) {
    if (Number.isNaN(out[i])) continue;
    for (let j = prev + 1; j < i; j++)
      out[j] = prev < 0 ? out[i] : out[prev] + ((out[i] - out[prev]) * (j - prev)) / (i - prev);
    prev = i;
  }
  for (let j = prev + 1; j < out.length; j++) out[j] = prev < 0 ? 0 : out[prev];
  return out;
}

/** Moving average over a window measured in metres rather than samples. */
function smooth(src: ArrayLike<number>, dist: Float64Array, radius: number): Float32Array {
  const n = src.length;
  const sum = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) sum[i + 1] = sum[i] + src[i];
  const out = new Float32Array(n);
  let a = 0, b = 0;
  for (let i = 0; i < n; i++) {
    while (dist[a] < dist[i] - radius) a++;
    while (b < n && dist[b] <= dist[i] + radius) b++;
    out[i] = (sum[b] - sum[a]) / (b - a);
  }
  return out;
}

export function computeSeries(track: Track, sampleTerrain?: (i: number) => number): Series {
  const n = track.lat.length;
  const dist = new Float64Array(n);
  const starts = new Set(track.segments);
  for (let i = 1; i < n; i++)
    dist[i] = dist[i - 1] +
      (starts.has(i) ? 0 : haversine(track.lat[i - 1], track.lon[i - 1], track.lat[i], track.lon[i]));

  let known = 0;
  for (let i = 0; i < n; i++) if (!Number.isNaN(track.ele[i])) known++;
  const raw = known < n * 0.5 && sampleTerrain
    ? Float32Array.from({ length: n }, (_, i) => sampleTerrain(i))
    : fillGaps(track.ele);
  const ele = smooth(raw, dist, 15);

  const grade = new Float32Array(n);
  const W = 50;
  let a = 0, b = 0;
  for (let i = 0; i < n; i++) {
    while (dist[a] < dist[i] - W) a++;
    while (b < n - 1 && dist[b] < dist[i] + W) b++;
    const run = dist[b] - dist[a];
    grade[i] = run > 10 ? Math.max(-45, Math.min(45, ((ele[b] - ele[a]) / run) * 100)) : 0;
  }

  let speed: Float32Array | null = null;
  if (hasTime(track)) {
    const v = new Float32Array(n);
    for (let i = 1; i < n; i++) {
      const dt = track.time[i] - track.time[i - 1];
      v[i] = dt > 0 && !starts.has(i) ? Math.min(40, (dist[i] - dist[i - 1]) / dt) : v[i - 1];
    }
    v[0] = v[1];
    speed = smooth(v, dist, 60);
  }
  return { dist, ele, grade, speed };
}

export function hasTime(t: Track): boolean {
  const n = t.time.length;
  return t.time[n - 1] > t.time[0];
}

export function computeStats(track: Track, series: Series): Stats {
  const n = track.lat.length;
  let gain = 0, loss = 0, minEle = Infinity, maxEle = -Infinity;
  // Hysteresis: GPS altitude jitters by a few metres, so summing every wiggle
  // can double the climb. Only count moves beyond a threshold.
  const THRESH = 3;
  let ref = series.ele[0];
  for (let i = 0; i < n; i++) {
    const e = series.ele[i];
    if (e < minEle) minEle = e;
    if (e > maxEle) maxEle = e;
    if (e - ref >= THRESH) {
      gain += e - ref;
      ref = e;
    } else if (ref - e >= THRESH) {
      loss += ref - e;
      ref = e;
    }
  }
  const timed = hasTime(track);
  let moving = 0;
  if (timed)
    for (let s = 0; s < track.segments.length; s++)
      for (let i = track.segments[s] + 1; i < segmentEnd(track, s); i++) {
        const dt = track.time[i] - track.time[i - 1];
        const d = series.dist[i] - series.dist[i - 1];
        if (dt > 0 && d / dt > 0.25) moving += dt;
      }
  let hrSum = 0, hrN = 0, hrMax = 0;
  for (const h of track.hr) {
    if (Number.isNaN(h)) continue;
    hrSum += h;
    hrN++;
    if (h > hrMax) hrMax = h;
  }
  return {
    distance: series.dist[n - 1],
    gain, loss, minEle, maxEle,
    movingTime: timed ? moving : null,
    elapsedTime: timed ? track.time[n - 1] - track.time[0] : null,
    startTime: Number.isNaN(track.time[0]) ? null : track.time[0],
    avgHr: hrN ? hrSum / hrN : null,
    maxHr: hrN ? hrMax : null,
  };
}

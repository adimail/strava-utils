import { clipLine, shapeOutline } from "../geo";
import { type Surface, trackToModel } from "../model";
import { resampleLine } from "../mesh";
import type { Dem, Series, Track } from "../types";

/** Open or closed isolines as flat x,y pairs in grid coordinates. */
export function isolines(d: Dem, level: number): number[][] {
  const { cols, rows, data } = d;
  // Nudge off exact sample values so no crossing falls on a grid point.
  const L = level + 1e-4;
  // Every cell edge has a unique id; each crossing is shared by two cells.
  const links = new Map<number, number[]>();
  const link = (a: number, b: number) => {
    for (const [p, q] of [[a, b], [b, a]]) {
      const l = links.get(p);
      if (l) l.push(q);
      else links.set(p, [q]);
    }
  };
  for (let r = 0; r < rows - 1; r++)
    for (let c = 0; c < cols - 1; c++) {
      const i = r * cols + c;
      const a = data[i], b = data[i + 1], e = data[i + cols + 1], f = data[i + cols];
      const top = i * 2, left = i * 2 + 1, bottom = (i + cols) * 2, right = (i + 1) * 2 + 1;
      const hit: number[] = [];
      if (a > L !== b > L) hit.push(top);
      if (b > L !== e > L) hit.push(right);
      if (e > L !== f > L) hit.push(bottom);
      if (f > L !== a > L) hit.push(left);
      if (hit.length === 2) link(hit[0], hit[1]);
      else if (hit.length === 4) {
        const same = (a + b + e + f) / 4 > L === a > L;
        link(top, same ? right : left);
        link(bottom, same ? left : right);
      }
    }
  const point = (id: number): [number, number] => {
    const i = id >> 1, c = i % cols, r = Math.floor(i / cols);
    const j = id & 1 ? i + cols : i + 1;
    const t = (L - data[i]) / (data[j] - data[i]);
    return id & 1 ? [c, r + t] : [c + t, r];
  };
  const seen = new Set<number>();
  const walk = (start: number): number[] => {
    const out: number[] = [];
    let at: number | undefined = start;
    while (at !== undefined) {
      seen.add(at);
      out.push(...point(at));
      at = links.get(at)!.find((n) => !seen.has(n));
    }
    return out;
  };
  const lines: number[][] = [];
  for (const [id, n] of links) if (n.length === 1 && !seen.has(id)) lines.push(walk(id));
  for (const id of links.keys())
    if (!seen.has(id)) {
      const l = walk(id);
      if (l.length > 4) l.push(l[0], l[1]);
      lines.push(l);
    }
  return lines;
}

/** A round interval that yields about `target` lines. */
export function contourInterval(range: number, target = 24): number {
  const raw = Math.max(range, 1) / target, p = 10 ** Math.floor(Math.log10(raw));
  for (const m of [1, 2, 2.5, 5, 10]) if (raw <= m * p) return m * p;
  return 10 * p;
}

const n2 = (v: number) => String(Math.round(v * 100) / 100);
function path(l: ArrayLike<number>): string {
  let d = `M${n2(l[0])} ${n2(l[1])}`;
  for (let i = 2; i < l.length; i += 2) d += `L${n2(l[i])} ${n2(l[i + 1])}`;
  return d;
}

/** Contour map in real millimetres: groups for cutting, engraving and route. */
export function contourSvg(s: Surface, track: Track, colors: { route: string }): string {
  const W = s.widthMm, H = s.heightMm, { dem } = s;
  const outline = shapeOutline(s.region.shape).map(([x, y]) => [(x * W) / 2, (y * H) / 2] as [number, number]);
  const step = contourInterval(dem.max - dem.min);
  const minor: string[] = [], major: string[] = [];
  const first = Math.ceil(dem.min / step);
  for (let k = first; k * step < dem.max; k++)
    for (const l of isolines(dem, k * step)) {
      const mm = l.map((v, i) => (i % 2 ? (0.5 - v / (dem.rows - 1)) * H : (v / (dem.cols - 1) - 0.5) * W));
      for (const part of clipLine(mm, outline)) {
        const pts = resampleLine(part, 0.25, 1e9).pts;
        if (pts.length > 4) (k % 5 === 0 ? major : minor).push(path(pts.map((v, i) => (i % 2 ? H / 2 - v : v + W / 2))));
      }
    }
  const xz = trackToModel(track, s.region, s.scale);
  const route = track.segments.map((a, k) => {
    const part = xz.subarray(a * 2, (track.segments[k + 1] ?? track.lat.length) * 2);
    return path(resampleLine(part, 0.25, 1e9).pts.map((v, i) => v + (i % 2 ? H : W) / 2));
  });
  const edge = path(outline.flatMap(([x, y]) => [x + W / 2, H / 2 - y])) + "Z";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${n2(W)}mm" height="${n2(H)}mm" viewBox="0 0 ${n2(W)} ${n2(H)}" fill="none" stroke-linecap="round" stroke-linejoin="round">
<desc>Contour interval ${step} m. Map data from OpenStreetMap, terrain from Mapzen.</desc>
<g id="contours" stroke="#555555" stroke-width="0.12"><path d="${minor.join("")}"/></g>
<g id="index-contours" stroke="#222222" stroke-width="0.25"><path d="${major.join("")}"/></g>
<g id="route" stroke="${colors.route}" stroke-width="0.9"><path d="${route.join("")}"/></g>
<g id="outline" stroke="#000000" stroke-width="0.2"><path d="${edge}"/></g>
</svg>
`;
}

/** Just the line, scaled into a tidy box: for tattoos, stickers and logos. */
export function routeSvg(s: Surface, track: Track, color: string): string {
  const xz = trackToModel(track, s.region, s.scale);
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (let i = 0; i < xz.length; i += 2) {
    x0 = Math.min(x0, xz[i]);
    x1 = Math.max(x1, xz[i]);
    y0 = Math.min(y0, xz[i + 1]);
    y1 = Math.max(y1, xz[i + 1]);
  }
  const k = 1000 / Math.max(x1 - x0, y1 - y0, 1e-6), pad = 30;
  const w = (x1 - x0) * k + pad * 2, h = (y1 - y0) * k + pad * 2;
  const d = track.segments.map((a, j) => {
    const part = xz.subarray(a * 2, (track.segments[j + 1] ?? track.lat.length) * 2);
    return path(resampleLine(Float32Array.from(part, (v, i) => (v - (i % 2 ? y0 : x0)) * k + pad), 1.5, 1e9).pts);
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n2(w)} ${n2(h)}"><path d="${d.join("")}" fill="none" stroke="${color}" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/></svg>\n`;
}

export function profileSvg(series: Series, color: string): string {
  const W = 1200, H = 300, n = series.ele.length, total = series.dist[n - 1] || 1;
  let lo = Infinity, hi = -Infinity;
  for (const e of series.ele) {
    lo = Math.min(lo, e);
    hi = Math.max(hi, e);
  }
  const pts: number[] = [];
  const skip = Math.max(1, Math.floor(n / 1500));
  for (let i = 0; i < n; i = i < n - 1 ? Math.min(n - 1, i + skip) : n)
    pts.push((series.dist[i] / total) * W, H - 20 - ((series.ele[i] - lo) / (hi - lo || 1)) * (H - 50));
  const line = path(pts);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}"><path d="${line}L${W} ${H}L0 ${H}Z" fill="${color}" fill-opacity="0.18"/><path d="${line}" fill="none" stroke="${color}" stroke-width="4" stroke-linejoin="round"/></svg>\n`;
}

import type { Rasterizer } from "./model";

const MAX = 1400;

/** Canvas-based coverage raster; needs OffscreenCanvas (any current browser). */
export const canvasRaster: Rasterizer = (s, polygons, lines) => {
  const k = Math.min(3 / s.cell, MAX / s.size);
  const W = Math.ceil(s.widthMm * k), H = Math.ceil(s.heightMm * k);
  const ctx = new OffscreenCanvas(W, H).getContext("2d", { willReadFrequently: true })!;
  const m = s.scale * k, cx = W / 2, cy = H / 2;
  const trace = (r: Float32Array) => {
    ctx.moveTo(cx + r[0] * m, cy - r[1] * m);
    for (let i = 2; i < r.length; i += 2) ctx.lineTo(cx + r[i] * m, cy - r[i + 1] * m);
  };
  ctx.fillStyle = ctx.strokeStyle = "#fff";
  ctx.lineCap = ctx.lineJoin = "round";
  for (const rings of polygons) {
    ctx.beginPath();
    for (const r of rings) if (r.length >= 6) { trace(r); ctx.closePath(); }
    ctx.fill("evenodd");
    // Hairline overlap hides the seams between neighbouring tiles.
    ctx.lineWidth = 0.6;
    ctx.stroke();
  }
  for (const l of lines) {
    ctx.beginPath();
    ctx.lineWidth = l.width * k;
    trace(l.line);
    ctx.stroke();
  }
  const px = ctx.getImageData(0, 0, W, H).data;
  // Average over roughly one mesh cell with an integral image.
  const sum = new Float64Array((W + 1) * (H + 1));
  for (let y = 0; y < H; y++)
    for (let x = 0, row = 0; x < W; x++) {
      row += px[(y * W + x) * 4 + 3];
      sum[(y + 1) * (W + 1) + x + 1] = sum[y * (W + 1) + x + 1] + row;
    }
  const r = Math.max(1, Math.round((s.cell * k) / 2));
  const n = s.ground.length, out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = Math.round(cx + s.grid.xz[i * 2] * k), y = Math.round(cy + s.grid.xz[i * 2 + 1] * k);
    const x0 = Math.max(0, Math.min(W - 1, x - r)), x1 = Math.max(x0 + 1, Math.min(W, x + r));
    const y0 = Math.max(0, Math.min(H - 1, y - r)), y1 = Math.max(y0 + 1, Math.min(H, y + r));
    const t = sum[y1 * (W + 1) + x1] - sum[y0 * (W + 1) + x1] - sum[y1 * (W + 1) + x0] + sum[y0 * (W + 1) + x0];
    out[i] = t / ((x1 - x0) * (y1 - y0) * 255);
  }
  return out;
};

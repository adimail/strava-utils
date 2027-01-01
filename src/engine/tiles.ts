import { decodeTerrarium, type TileFetcher } from "./dem";
import type { VectorFetcher } from "./features";

/** Override at build time to self-host, e.g. with this repo's Tegola service. */
const TERRAIN_URL = import.meta.env.PUBLIC_TERRAIN_TILES_URL ||
  "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png";
const VECTOR_URL = import.meta.env.PUBLIC_VECTOR_TILES_URL || "https://tiles.openfreemap.org/planet";

const CACHE = "topographer-tiles-v1";
const CONCURRENCY = 10;

let active = 0;
const waiting: (() => void)[] = [];
async function slot<T>(run: () => Promise<T>): Promise<T> {
  if (active >= CONCURRENCY) await new Promise<void>((r) => waiting.push(r));
  active++;
  try {
    return await run();
  } finally {
    active--;
    waiting.shift()?.();
  }
}

/** Persistent cache: reopening a route is instant and works offline. */
const cache = "caches" in self ? caches.open(CACHE).catch(() => null) : Promise.resolve(null);

async function load(url: string): Promise<ArrayBuffer | null> {
  const store = await cache;
  const hit = await store?.match(url);
  if (hit) return hit.arrayBuffer();
  return slot(async () => {
    for (let attempt = 0; ; attempt++) {
      try {
        const res = await fetch(url, { signal: AbortSignal.timeout(20000) });
        if (res.status === 404 || res.status === 403) return null;
        if (res.status === 204) return new ArrayBuffer(0);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const body = await res.arrayBuffer();
        // Never let a full disk break the app.
        store?.put(url, new Response(body.slice(0))).catch(() => {});
        return body;
      } catch {
        if (attempt === 2) return null;
        await new Promise((r) => setTimeout(r, 400 * 3 ** attempt));
      }
    }
  });
}

const fill = (t: string, z: number, x: number, y: number) =>
  t.replace("{z}", String(z)).replace("{x}", String(x)).replace("{y}", String(y));

export const fetchTerrain: TileFetcher = async (z, x, y) => {
  const body = await load(fill(TERRAIN_URL, z, x, y));
  if (!body?.byteLength) return null;
  // The pixels are data: any colour management would corrupt the heights.
  const bmp = await createImageBitmap(new Blob([body], { type: "image/png" }), {
    colorSpaceConversion: "none", premultiplyAlpha: "none",
  });
  const ctx = new OffscreenCanvas(bmp.width, bmp.height).getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(bmp, 0, 0);
  bmp.close();
  return decodeTerrarium(ctx.getImageData(0, 0, 256, 256).data);
};

let template: Promise<string | null> | null = null;
function vectorTemplate(): Promise<string | null> {
  if (VECTOR_URL.includes("{z}")) return Promise.resolve(VECTOR_URL);
  // The endpoint is TileJSON; its tile URL changes with every weekly build.
  return (template ??= (async () => {
    const store = await cache;
    try {
      const res = await fetch(VECTOR_URL, { signal: AbortSignal.timeout(15000) });
      if (!res.ok) throw new Error();
      const url = (await res.clone().json()).tiles[0] as string;
      store?.put(VECTOR_URL, res).catch(() => {});
      return url;
    } catch {
      const old = await store?.match(VECTOR_URL);
      if (old) return (await old.json()).tiles[0] as string;
      template = null;
      return null;
    }
  })());
}

export const fetchVector: VectorFetcher = async (z, x, y) => {
  const t = await vectorTemplate();
  const body = t && (await load(fill(t, z, x, y)));
  return body ? new Uint8Array(body) : null;
};

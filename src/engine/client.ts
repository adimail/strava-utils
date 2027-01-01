import type { Args, Method, Request, Response, Result } from "./protocol";

let worker: Worker | null = null;
let next = 1;
const pending = new Map<number, {
  resolve: (v: any) => void;
  reject: (e: Error) => void;
  progress?: (f: number) => void;
}>();

function start(): Worker {
  const w = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
  w.onmessage = ({ data }: MessageEvent<Response>) => {
    const p = pending.get(data.id);
    if (!p) return;
    if ("progress" in data) return p.progress?.(data.progress);
    pending.delete(data.id);
    if (data.ok) p.resolve(data.result);
    else p.reject(new Error(data.error));
  };
  w.onerror = (e) => {
    for (const p of pending.values()) p.reject(new Error(e.message || "The 3D engine stopped unexpectedly. Reload the page."));
    pending.clear();
  };
  return w;
}

/** Call an engine method on the worker. */
export function engine<M extends Method>(method: M, args: Args<M>, progress?: (f: number) => void): Promise<Result<M>> {
  worker ??= start();
  const id = next++;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject, progress });
    worker!.postMessage({ id, method, args } satisfies Request);
  });
}

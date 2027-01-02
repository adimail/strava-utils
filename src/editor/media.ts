import { BufferTarget, canEncodeVideo, CanvasSource, Mp4OutputFormat, Output, QUALITY_VERY_HIGH, WebMOutputFormat } from "mediabunny";
import * as THREE from "three";
import { duration, km, metres, type Units } from "@/app/format";
import { type Theme, themeById } from "@/engine/themes";
import { modelHull } from "./ground";
import { uniforms } from "./materials";
import { FOV, flyover, frame, type Shot, turntable } from "./shots";
import { useEditor } from "./store";
import { stage } from "./Viewer";

export interface ImageSpec {
  width: number;
  height: number;
  /** Title, route line and stats laid over the render. */
  caption: boolean;
  transparent: boolean;
}

/** An offscreen renderer, so exports never disturb or resize the live view. */
function studio(width: number, height: number) {
  const gl = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: "high-performance" });
  const limit = gl.getContext().getParameter(gl.getContext().MAX_RENDERBUFFER_SIZE) as number;
  gl.setPixelRatio(Math.min(1, limit / Math.max(width, height)));
  gl.setSize(width, height, false);
  gl.toneMapping = THREE.NeutralToneMapping;
  gl.shadowMap.enabled = true;
  gl.shadowMap.type = THREE.PCFSoftShadowMap;
  gl.shadowMap.autoUpdate = false;
  gl.shadowMap.needsUpdate = true;
  const camera = new THREE.PerspectiveCamera(FOV, width / height, 2, 6000);
  return {
    canvas: gl.domElement,
    /** Recompute shadows on the next draw, after the model changed. */
    reshade() {
      gl.shadowMap.needsUpdate = true;
    },
    draw(scene: THREE.Scene, shot: Shot, rise = 0) {
      camera.position.copy(shot.position);
      camera.lookAt(shot.target);
      // Slide the picture up to leave room for the caption.
      if (rise) camera.setViewOffset(width, height, 0, height * rise, width, height);
      camera.updateProjectionMatrix();
      // Same line weight relative to the picture, whatever its resolution.
      const line = uniforms.uLine.value;
      uniforms.uLine.value = (Math.sqrt(width * height) / 1900) * gl.getPixelRatio();
      gl.render(scene, camera);
      uniforms.uLine.value = line;
    },
    dispose() {
      gl.dispose();
      gl.forceContextLoss();
    },
  };
}

function backdrop(ctx: CanvasRenderingContext2D, w: number, h: number, theme: Theme) {
  const g = ctx.createRadialGradient(w / 2, h * 0.42, 0, w / 2, h * 0.5, Math.hypot(w, h) * 0.6);
  g.addColorStop(0, theme.background[0]);
  g.addColorStop(1, theme.background[1]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

const FONT = `"Host Grotesk Variable", system-ui, sans-serif`;

function caption(ctx: CanvasRenderingContext2D, w: number, h: number, theme: Theme, units: Units) {
  const { project, terrain } = useEditor.getState();
  if (!project || !terrain) return;
  const { stats } = terrain;
  const u = Math.min(w, h * 0.8) / 100, x = w * 0.07, ink = theme.light ? "#1d1a17" : "#ffffff";
  ctx.fillStyle = ink;
  ctx.textBaseline = "alphabetic";
  let size = 7 * u;
  ctx.font = `600 ${size}px ${FONT}`;
  const fits = (w * 0.86) / ctx.measureText(project.name).width;
  size *= Math.min(1, fits);
  ctx.font = `600 ${size}px ${FONT}`;
  ctx.letterSpacing = `${-size * 0.025}px`;
  ctx.fillText(project.name, x, h - 15.5 * u);
  const items: [string, string][] = [
    ["Distance", km(stats.distance, units)],
    ["Elevation gain", metres(stats.gain, units)],
    stats.movingTime ? ["Moving time", duration(stats.movingTime)] : ["Highest point", metres(stats.maxEle, units)],
  ];
  ctx.letterSpacing = "0px";
  items.forEach(([label, value], i) => {
    const cx = x + i * Math.min((w * 0.86) / 3, 30 * u);
    ctx.globalAlpha = 0.65;
    ctx.font = `500 ${2.1 * u}px ${FONT}`;
    ctx.fillText(label, cx, h - 10.6 * u);
    ctx.globalAlpha = 1;
    ctx.font = `600 ${3.6 * u}px ${FONT}`;
    ctx.fillText(value, cx, h - 6.4 * u);
  });
  ctx.globalAlpha = 0.45;
  ctx.font = `400 ${1.25 * u}px ${FONT}`;
  ctx.fillText("Map data © OpenStreetMap contributors. Terrain: Mapzen / AWS Terrain Tiles.", x, h - 2.6 * u);
  ctx.globalAlpha = 1;
}

/** Keep the angle the person is looking from, but reframe it for the format. */
function currentShot(aspect: number, margin: number): Shot {
  const { terrain, settings } = useEditor.getState();
  const dir = new THREE.Vector3();
  stage.camera!.getWorldDirection(dir).negate();
  return frame(modelHull(terrain!, settings), dir, aspect, margin);
}

export function renderImage(spec: ImageSpec, units: Units, type = "image/png"): Promise<Blob> {
  const { width: w, height: h } = spec;
  return stage.capture(async (scene) => {
    await document.fonts.load(`600 40px ${FONT}`).catch(() => {});
    const theme = themeById(useEditor.getState().settings.theme);
    const s = studio(w, h);
    try {
      const out = document.createElement("canvas");
      out.width = w;
      out.height = h;
      const ctx = out.getContext("2d")!;
      if (!spec.transparent) backdrop(ctx, w, h, theme);
      // The floor only exists to catch a shadow; drop it for cut-outs.
      const ground = ["floor", "rings"].map((n) => scene.getObjectByName(n));
      for (const g of ground) if (g) g.visible = !spec.transparent;
      try {
        s.draw(scene, currentShot(w / h, spec.caption ? (w > h ? 0.3 : 0.1) : 0.07), spec.caption ? 0.07 : 0);
      } finally {
        for (const g of ground) if (g) g.visible = true;
      }
      ctx.drawImage(s.canvas, 0, 0, w, h);
      if (spec.caption) caption(ctx, w, h, theme, units);
      return await new Promise<Blob>((ok, no) =>
        out.toBlob((b) => (b ? ok(b) : no(new Error("The image was too large for this device."))), type, 0.9));
    } finally {
      s.dispose();
    }
  });
}

/** Library picture. Cheap enough to take while someone is working. */
export function renderThumbnail(): string {
  const w = 640, h = 440, out = document.createElement("canvas");
  out.width = w;
  out.height = h;
  const ctx = out.getContext("2d")!;
  backdrop(ctx, w, h, themeById(useEditor.getState().settings.theme));
  // Heights match, so a wide canvas is cropped and a narrow one gains backdrop.
  stage.snapshot(
    (aspect) => currentShot(Math.min(aspect, w / h), 0.06),
    (c) => {
      const wide = (c.width * h) / c.height;
      ctx.drawImage(c, (w - wide) / 2, 0, wide, h);
    },
  );
  return out.toDataURL("image/webp", 0.88);
}

export interface VideoSpec {
  kind: "turntable" | "flyover";
  width: number;
  height: number;
  seconds: number;
  caption: boolean;
}

/** Renders every frame exactly, so the result is smooth on any machine. */
export async function renderVideo(
  spec: VideoSpec, units: Units, progress: (f: number) => void, signal: AbortSignal,
): Promise<{ blob: Blob; extension: string }> {
  const { width, height, seconds, kind } = spec;
  if (typeof VideoEncoder === "undefined")
    throw new Error("This browser cannot encode video. Use a current version of Chrome, Edge, Safari or Firefox.");
  const mp4 = await canEncodeVideo("avc", { width, height });
  const codec = mp4 ? "avc" : (await canEncodeVideo("vp9", { width, height })) ? "vp9" : "vp8";
  return stage.capture(async (scene) => {
    await document.fonts.load(`600 40px ${FONT}`).catch(() => {});
    const { terrain, settings } = useEditor.getState();
    if (!terrain) throw new Error("The model is not ready yet.");
    const theme = themeById(settings.theme);
    const s = studio(width, height);
    const out = document.createElement("canvas");
    out.width = width;
    out.height = height;
    const ctx = out.getContext("2d")!;
    // Backdrop and caption never change, so draw them once.
    const still = (fn: (c: CanvasRenderingContext2D) => void) => {
      const c = document.createElement("canvas");
      c.width = width;
      c.height = height;
      fn(c.getContext("2d")!);
      return c;
    };
    const back = still((c) => backdrop(c, width, height, theme));
    const front = spec.caption ? still((c) => caption(c, width, height, theme, units)) : null;
    const target = new BufferTarget();
    const output = new Output({ format: mp4 ? new Mp4OutputFormat({ fastStart: "in-memory" }) : new WebMOutputFormat(), target });
    const source = new CanvasSource(out, { codec, quality: QUALITY_VERY_HIGH });
    output.addVideoTrack(source, { frameRate: 30 });
    try {
      await output.start();
      const frames = Math.round(seconds * 30), aspect = width / height;
      // Hold the finished route for the last moment of a flyover.
      const hold = kind === "flyover" ? 30 : 0;
      for (let i = 0; i < frames; i++) {
        if (signal.aborted) throw new DOMException("Cancelled", "AbortError");
        const f = kind === "turntable" ? i / frames : Math.min(1, i / (frames - 1 - hold));
        if (kind === "flyover") {
          stage.reveal(f);
          s.reshade();
        }
        s.draw(scene, (kind === "turntable" ? turntable : flyover)(terrain, settings, f, aspect), front ? 0.07 : 0);
        ctx.drawImage(back, 0, 0);
        ctx.drawImage(s.canvas, 0, 0, width, height);
        if (front) ctx.drawImage(front, 0, 0);
        await source.add(i / 30, 1 / 30);
        progress((i + 1) / frames);
        // Let the page breathe so the cancel button stays responsive.
        if (i % 4 === 0) await new Promise((r) => setTimeout(r));
      }
      await output.finalize();
      return { blob: new Blob([target.buffer!], { type: mp4 ? "video/mp4" : "video/webm" }), extension: mp4 ? "mp4" : "webm" };
    } catch (e) {
      await output.cancel().catch(() => {});
      throw e;
    } finally {
      s.dispose();
    }
  });
}

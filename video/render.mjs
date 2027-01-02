/**
 * Renders the explainer to public/samples. Needs ffmpeg and a Chromium:
 *
 *   bun add --no-save playwright-core
 *   bunx rsbuild dev -c video/rsbuild.config.ts
 *   CHROME=/path/to/chrome node video/render.mjs
 *
 * `--at 1,4.5,8` writes single frames instead, to check the design quickly.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";

const FPS = 60, WORKERS = 4;
const SIZES = { how: { width: 1600, height: 900 }, "how-tall": { width: 1080, height: 1350 } };
const arg = (n) => (process.argv.includes(n) ? process.argv[process.argv.indexOf(n) + 1] : null);
const only = arg("--size"), stills = arg("--at")?.split(",").map(Number), dir = arg("--out") ?? join(tmpdir(), "explainer");
const target = new URL("../public/samples/", import.meta.url).pathname;

async function open(viewport) {
  const browser = await chromium.launch({ executablePath: process.env.CHROME, args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] });
  const page = await browser.newPage({ viewport });
  page.on("pageerror", (e) => { console.error(e.message); process.exit(1); });
  await page.goto("http://localhost:4188/?still");
  await page.waitForFunction(() => window.seek, null, { timeout: 60_000 });
  return { browser, page };
}

for (const [name, viewport] of Object.entries(SIZES)) {
  if (only && only !== name) continue;
  const frames = join(dir, name);
  rmSync(frames, { recursive: true, force: true });
  mkdirSync(frames, { recursive: true });
  const shoot = async (page, t, file) => {
    await page.evaluate((s) => window.seek(s), t);
    await page.screenshot({ path: join(frames, file), type: "jpeg", quality: 97 });
  };
  if (stills) {
    const { browser, page } = await open(viewport);
    for (const t of stills) await shoot(page, t, `at-${t.toFixed(2).padStart(5, "0")}.jpg`);
    await browser.close();
    continue;
  }
  // Every frame stands alone, so several browsers can share the work.
  await Promise.all(Array.from({ length: WORKERS }, async (_, w) => {
    const { browser, page } = await open(viewport);
    const total = Math.round((await page.evaluate(() => window.duration)) * FPS);
    for (let i = w; i < total; i += WORKERS) await shoot(page, i / FPS, `${String(i).padStart(5, "0")}.jpg`);
    await browser.close();
  }));
  const input = ["-v", "error", "-y", "-framerate", String(FPS), "-i", join(frames, "%05d.jpg")];
  execFileSync("ffmpeg", [...input, "-c:v", "libx264", "-preset", "slow", "-crf", "24", "-pix_fmt", "yuv420p", "-movflags", "+faststart", join(target, `${name}.mp4`)]);
  execFileSync("ffmpeg", ["-v", "error", "-y", "-i", join(frames, `${String(Math.round(5.7 * FPS)).padStart(5, "0")}.jpg`), "-q:v", "4", join(target, `${name}.jpg`)]);
}

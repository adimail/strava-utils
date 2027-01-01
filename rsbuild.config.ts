import { defineConfig } from "@rsbuild/core";
import { pluginReact } from "@rsbuild/plugin-react";
import { tanstackRouter } from "@tanstack/router-plugin/rspack";

/** Where the site is served from, e.g. /strava-utils on GitHub Pages. */
const base = `/${(process.env.BASE_PATH ?? "").replace(/^\/+|\/+$/g, "")}`;
const root = base === "/" ? "/" : `${base}/`;

export default defineConfig({
  server: { base },
  output: { assetPrefix: root },
  plugins: [pluginReact()],
  html: {
    title: "Topographer: turn your paths into 3D landscapes",
    meta: {
      description: "Turn a GPX, FIT or TCX file into a 3D terrain model you can print, share or animate. Runs entirely in your browser.",
      "theme-color": "#0a0a0a",
      viewport: "width=device-width, initial-scale=1, viewport-fit=cover",
    },
    tags: [
      { tag: "link", attrs: { rel: "icon", href: `${root}icon.svg`, type: "image/svg+xml" }, publicPath: false },
      { tag: "link", attrs: { rel: "apple-touch-icon", href: `${root}icon-180.png` }, publicPath: false },
      { tag: "link", attrs: { rel: "manifest", href: `${root}site.webmanifest` }, publicPath: false },
    ],
  },
  source: { entry: { index: "./src/main.tsx" } },
  tools: {
    rspack: {
      plugins: [tanstackRouter({ target: "react", autoCodeSplitting: true })],
    },
    postcss: { postcssOptions: { plugins: ["@tailwindcss/postcss"] } },
  },
});

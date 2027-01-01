import { defineConfig } from "@rsbuild/core";
import { pluginReact } from "@rsbuild/plugin-react";
import { tanstackRouter } from "@tanstack/router-plugin/rspack";

export default defineConfig({
  plugins: [pluginReact()],
  html: {
    title: "Topographer: turn your paths into 3D landscapes",
    meta: {
      description: "Turn a GPX, FIT or TCX file into a 3D terrain model you can print, share or animate. Runs entirely in your browser.",
      "theme-color": "#131110",
      viewport: "width=device-width, initial-scale=1, viewport-fit=cover",
    },
    tags: [
      { tag: "link", attrs: { rel: "icon", href: "/icon.svg", type: "image/svg+xml" } },
      { tag: "link", attrs: { rel: "apple-touch-icon", href: "/icon-180.png" } },
      { tag: "link", attrs: { rel: "manifest", href: "/site.webmanifest" } },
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

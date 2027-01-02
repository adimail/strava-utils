import { defineConfig } from "@rsbuild/core";

/** The explainer on the home page. Built on its own, never shipped with the app. */
export default defineConfig({
  root: import.meta.dirname,
  source: { entry: { index: "./main.ts" }, tsconfigPath: "../tsconfig.json" },
  server: { port: 4188, strictPort: true, publicDir: { name: "../public" } },
  dev: { hmr: false, liveReload: false },
  resolve: { alias: { "@": "../src" } },
  output: { distPath: { root: "../node_modules/.cache/video" } },
  html: { title: "Explainer" },
});

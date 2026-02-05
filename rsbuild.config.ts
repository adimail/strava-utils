import { defineConfig } from "@rsbuild/core";
import { pluginReact } from "@rsbuild/plugin-react";
import { tanstackRouter } from "@tanstack/router-plugin/rspack";
import { pluginCssMinimizer } from "@rsbuild/plugin-css-minimizer";

export default defineConfig({
  plugins: [pluginReact(), pluginCssMinimizer()],
  html: {
    title: "StravaMap3D",
    meta: {
      description: "Boilerplate for React applications",
    },
    // appIcon: {
    //   name: "StravaMap3D",
    //   filename: "public/site.webmanifest",
    //   icons: [
    //     {
    //       src: "public/favicon-96x96.png",
    //       size: 96,
    //     },
    //     {
    //       src: "public/apple-touch-icon.png",
    //       target: "apple-touch-icon",
    //       size: 180,
    //     },
    //   ],
    // },
  },
  source: {
    entry: {
      index: "./src/main.tsx",
    },
  },
  tools: {
    lightningcssLoader: false,
    rspack: {
      experiments: {
        css: true,
      },
      plugins: [
        tanstackRouter({
          target: "react",
          autoCodeSplitting: false,
        }),
      ],
    },
    postcss: {
      postcssOptions: {
        plugins: ["@tailwindcss/postcss"],
      },
    },
  },
  server: {
    proxy: {
      "/api": {
        target: "http://127.0.0.1:5000",
        changeOrigin: true,
        secure: false,
        pathRewrite: { "^/api": "" },
      },
    },
  },
});

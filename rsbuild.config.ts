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
      // Dev Mode: Proxy to Docker services exposed on localhost
      // API Proxy: localhost:3000/api/v1 -> localhost:5000/v1
      "/api": {
        target: "http://localhost:5000",
        changeOrigin: true,
        secure: false,
        pathRewrite: { "^/api": "" },
      },
      // Tiles Proxy: localhost:3000/maps/... -> localhost:8080/maps/...
      "/maps": {
        target: "http://localhost:8080",
        changeOrigin: true,
        secure: false,
      },
      // Backend go Proxy: localhost:8090/... -> localhost:8080/backend/...
      "/backend": {
        target: "http://localhost:8090",
        changeOrigin: true,
        secure: false,
        pathRewrite: { "^/backend": "" },
      },
    },
  },
});

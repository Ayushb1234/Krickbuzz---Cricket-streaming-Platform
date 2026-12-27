import { defineConfig } from "vite";

import react from "@vitejs/plugin-react";

import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  devtools: {
    // Remove this `apply` property to enable devtools for build as well
    apply: 'serve',
  },

  plugins: [
    react(),

    VitePWA({
      strategies: "injectManifest",

      srcDir: "src",

      filename: "sw.js",

      registerType: "autoUpdate",

      injectRegister: false,

      includeAssets: [
        "icon-192.png",
        "icon-512.png",
      ],

      manifest: {
        id: "/",

        name:
          "Krikbuzz Live Cricket Match Centre",

        short_name: "Krikbuzz",

        description:
          "Live cricket scores, commentary, predictions and AI.",

        start_url: "/",

        scope: "/",

        display: "standalone",

        theme_color: "#0b1220",

        background_color: "#0b1220",

        icons: [
          {
            src: "/icon-192.png",
            sizes: "192x192",
            type: "image/png",
            purpose: "any",
          },

          {
            src: "/icon-512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "any maskable",
          },
        ],
      },

      injectManifest: {
        globPatterns: [
          "**/*.{js,css,html,svg,png,ico,woff2}",
        ],
      },
    }),
  ],
});

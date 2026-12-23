
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import path from "node:path";

export default defineConfig({
  base: "/",
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      manifest: {
        id: "/",
        name: "NeverLost Japan",
        short_name: "NeverLost",
        description: "Japanese courses, videos and PDF resources.",
        theme_color: "#050505",
        background_color: "#050505",
        scope: "/",
        start_url: "/",
        display: "standalone",
        icons: [
          { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
          { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
          { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: {
        globPatterns: ["index.html", "registerSW.js", "assets/*.js", "assets/*.css", "icons/*.png", "images/logo.png"],
        globIgnores: ["**/pdf.worker*.mjs", "**/PdfViewer-*.js"],
        navigateFallback: "index.html",
        navigateFallbackDenylist: [/^\/api(?:\/|$)/, /^\/auth(?:\/|$)/],
        cleanupOutdatedCaches: true,
        runtimeCaching: [{
          urlPattern: ({ url, sameOrigin }) => sameOrigin && url.pathname.startsWith("/images/"),
          handler: "StaleWhileRevalidate",
          options: {
            cacheName: "nl-public-images-v1",
            cacheableResponse: { statuses: [200] },
            expiration: { maxEntries: 50, maxAgeSeconds: 30 * 24 * 60 * 60 },
          },
        }],
      },
    }),
  ],
  resolve: { alias: { "@": path.resolve(__dirname, "./src") } },
  server: {
    proxy: {
      "/api": { target: process.env.NL_API_PROXY || "http://127.0.0.1:8787", changeOrigin: true },
    },
  },
});

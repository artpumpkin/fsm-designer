import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import { VitePWA } from "vite-plugin-pwa";

/** Preloads the Latin UI font so text doesn't wait for the stylesheet to discover it. */
function preloadFont(): Plugin {
  return {
    name: "preload-font",
    apply: "build",
    transformIndexHtml: {
      order: "post",
      handler(_html, ctx) {
        const file = Object.keys(ctx.bundle ?? {}).find((f) => /plus-jakarta-sans-latin-wght-normal-.*\.woff2$/.test(f));
        if (!file) return [];
        return [{ tag: "link", attrs: { rel: "preload", as: "font", type: "font/woff2", href: `/${file}`, crossorigin: "" }, injectTo: "head" }];
      },
    },
  };
}

export default defineConfig({
  root: ".",
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "src/client"),
      "@core": path.resolve(import.meta.dirname, "src/core"),
    },
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
    target: "es2022",
    rolldownOptions: {
      output: {
        // React in its own long-lived chunk: app deploys don't invalidate it.
        codeSplitting: {
          groups: [
            { name: "react", test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
          ],
        },
      },
    },
  },
  server: { port: 5175, strictPort: true },
  preview: { port: 4175, strictPort: true },
  plugins: [
    react(),
    tailwindcss(),
    preloadFont(),
    VitePWA({
      registerType: "prompt",
      injectRegister: false,
      includeAssets: ["favicon.svg", "icons/apple-touch-icon.png", "robots.txt", "sitemap.xml", "llms.txt"],
      manifest: {
        id: "/",
        name: "FSM Designer",
        short_name: "FSM Designer",
        description: "Draw, simulate and export finite state machines (DFA, NFA, ε-NFA) in your browser.",
        start_url: "/",
        scope: "/",
        display: "standalone",
        display_override: ["window-controls-overlay", "standalone"],
        orientation: "any",
        background_color: "#0f0d16",
        theme_color: "#6c4fb3",
        categories: ["education", "productivity", "developer"],
        icons: [
          { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
          { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,svg,png,ico,txt,xml}", "**/*latin-wght-normal*.woff2"],
        globIgnores: ["**/og-image.png"],
        navigateFallback: "/index.html",
        cleanupOutdatedCaches: true,
      },
      devOptions: { enabled: false },
    }),
  ],
});

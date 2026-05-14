import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "path";

// Static build config for Vercel / GitHub Pages deployment.
// No PORT or BASE_PATH env vars required.
// Set VITE_API_BASE_URL to your backend URL (e.g. https://your-repl.replit.app)
// Set VITE_BASE_PATH to "/" for Vercel or "/repo-name/" for GitHub Pages

const basePath = process.env.VITE_BASE_PATH ?? "/";

export default defineConfig({
  base: basePath,
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "src"),
      "@assets": path.resolve(import.meta.dirname, "..", "..", "attached_assets"),
    },
    dedupe: ["react", "react-dom"],
  },
  root: path.resolve(import.meta.dirname),
  build: {
    outDir: path.resolve(import.meta.dirname, "dist/static"),
    emptyOutDir: true,
  },
});

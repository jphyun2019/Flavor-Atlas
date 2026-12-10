import { defineConfig } from 'vite';

// Relative base so the built site works from any path (GitHub Pages, Vercel, a subfolder).
export default defineConfig({
  base: './',
  build: { outDir: 'dist', assetsInlineLimit: 0, chunkSizeWarningLimit: 900 },
});

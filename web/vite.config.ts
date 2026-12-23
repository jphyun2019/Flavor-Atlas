import { defineConfig } from 'vite';

// The site is served from the root of its domain, and pages such as /@name load the same files.
export default defineConfig({
  base: '/',
  build: { outDir: 'dist', assetsInlineLimit: 0, chunkSizeWarningLimit: 900 },
});

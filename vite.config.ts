/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import { graficaPlugin } from './tools/grafica-plugin.mjs';
import { mirrorPlugin } from './tools/mirror-plugin.mjs';

export default defineConfig({
  // Relative base: the build works both on GitHub Pages (/<repo>/) and locally.
  base: './',
  // dev only: slot 3 is a read-only mirror of her latest game (tools/mirror-plugin.mjs)
  // and the reports of the graphics cockpit, /grafica.html (tools/grafica-plugin.mjs)
  plugins: [mirrorPlugin(), graficaPlugin()],
  server: {
    // On Windows the native watcher sometimes misses two quick saves of the same file
    // and keeps serving a half-updated module. Polling is slower but never misses.
    watch: { usePolling: true, interval: 120 },
  },
  build: {
    target: 'es2022',
    assetsInlineLimit: 0, // keep pixel-art PNGs as separate files
    chunkSizeWarningLimit: 1600, // Phaser alone is ~1.3 MB minified (~360 kB gzip)
  },
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
    passWithNoTests: true,
  },
});

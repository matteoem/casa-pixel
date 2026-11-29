/// <reference types="vitest/config" />
import { defineConfig } from 'vite';

export default defineConfig({
  // Relative base: the build works both on GitHub Pages (/<repo>/) and locally.
  base: './',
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

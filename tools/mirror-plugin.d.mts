import type { Plugin } from 'vite';

/** Dev server only: GET /__specchio, her latest game read from the backup repo (read only). */
export function mirrorPlugin(): Plugin;

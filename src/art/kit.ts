import type { Pen } from './grid';

/**
 * Shading helpers so detailed sprites stay consistent: light comes from the top-left,
 * outlines are dark warm brown ('#'), corners are softened.
 */

/** Deterministic noise in [0, 1). */
export function noise(x: number, y: number, seed = 0): number {
  let h = (x * 374761393 + y * 668265263 + seed * 982451653) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Outline with the four corner pixels removed. */
export function roundFrame(p: Pen, x: number, y: number, w: number, h: number, ch = '#'): void {
  p.frame(x, y, w, h, ch);
  p.px(x, y, '.').px(x + w - 1, y, '.').px(x, y + h - 1, '.').px(x + w - 1, y + h - 1, '.');
}

/**
 * A solid box seen in 3/4 view: lit top face of `topH` rows, darker front face.
 * `ramp` is dark -> light (at least 5 entries).
 */
export function box(p: Pen, x: number, y: number, w: number, h: number, topH: number, ramp: readonly string[]): void {
  const [d0, d1, d2, d3, d4, d5] = [ramp[0], ramp[1], ramp[2], ramp[3], ramp[4], ramp[5] ?? ramp[4]] as string[];
  p.rect(x + 1, y + 1, w - 2, topH, d3 as string);
  p.rect(x + 1, y + 1, w - 2, 1, d5 as string);
  p.rect(x + 1, y + topH, w - 2, 1, d4 as string);
  p.rect(x + 1, y + topH + 1, w - 2, h - topH - 2, d2 as string);
  p.rect(x + 1, y + topH + 1, w - 2, 1, d1 as string); // shadow under the top edge
  p.rect(x + 1, y + h - 3, w - 2, 2, d1 as string);
  p.rect(x + 1, y + topH + 2, 1, h - topH - 5, d3 as string); // left edge catches light
  p.rect(x + w - 2, y + topH + 2, 1, h - topH - 4, d1 as string);
  p.px(x + 1, y + h - 2, d0 as string);
  roundFrame(p, x, y, w, h);
}

/** Wood grain: short horizontal streaks inside a rectangle. */
export function grain(p: Pen, x: number, y: number, w: number, h: number, ch: string, seed: number, density = 0.06): void {
  for (let j = y; j < y + h; j++) {
    for (let i = x; i < x + w; i++) {
      if (noise(i, j, seed) < density) {
        const len = 2 + Math.floor(noise(i, j, seed + 1) * 4);
        p.rect(i, j, Math.min(len, x + w - i), 1, ch);
      }
    }
  }
}

/** Soft cushion: rounded outline, highlight top-left, shade bottom-right. ramp dark -> light (5). */
export function pillow(p: Pen, x: number, y: number, w: number, h: number, ramp: readonly string[]): void {
  const [r0, r1, r2, r3, r4] = ramp as string[];
  p.rect(x + 1, y + 1, w - 2, h - 2, r2 as string);
  p.rect(x + 1, y + h - 2, w - 2, 1, r1 as string);
  p.rect(x + w - 2, y + 1, 1, h - 2, r1 as string);
  p.rect(x + 2, y + 1, w - 4, 1, r3 as string);
  p.rect(x + 1, y + 2, 1, h - 4, r3 as string);
  p.px(x + 2, y + 2, r4 as string).px(x + 3, y + 2, r4 as string);
  p.px(x + w - 2, y + h - 2, r0 as string);
  roundFrame(p, x, y, w, h);
}

/** Scalloped crochet doily (centrino), the old-lady-house signature. */
export function doily(p: Pen, x: number, y: number, w: number, h: number): void {
  p.rect(x + 1, y + 1, w - 2, h - 2, 'N');
  for (let i = x + 1; i < x + w - 1; i += 2) p.px(i, y, 'N').px(i, y + h - 1, 'N');
  for (let j = y + 1; j < y + h - 1; j += 2) p.px(x, j, 'N').px(x + w - 1, j, 'N');
  for (let j = y + 2; j < y + h - 2; j += 2) for (let i = x + 2 + (j % 4 === 0 ? 1 : 0); i < x + w - 2; i += 2) p.px(i, j, 'n');
}

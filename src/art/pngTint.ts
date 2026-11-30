import { RAMP } from './ramps';
import { TINTS, type TintId } from './tints';

/**
 * Fabric colours for the generated (PNG) furniture: the fabric is recognised by its hue (the
 * sofa's green, the armchair's wine, the chairs' red cushions), and each of its pixels is mapped
 * by brightness onto the 5 tones of the chosen ramp. Wood, doilies and outlines are untouched.
 */
export const PNG_FABRIC: Readonly<Record<string, { readonly from: TintId; readonly hue: readonly [number, number] }>> = {
  'gen:sofa': { from: 'verde', hue: [60, 115] },
  'gen:bed': { from: 'blu', hue: [192, 232] },
  'gen:rug': { from: 'vino', hue: [333, 368] },
  'gen:bedsideRug': { from: 'vino', hue: [333, 368] },
  'gen:bathMat': { from: 'blu', hue: [188, 228] },
  'gen:armchairRed': { from: 'vino', hue: [322, 358] },
  'gen:diningChair': { from: 'vino', hue: [336, 365] },
};

function hex(c: string): [number, number, number] {
  return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
}

function hsv(r: number, g: number, b: number): [number, number, number] {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
  }
  return [(h * 60 + 360) % 360, max ? d / max : 0, max / 255];
}

function inRange(h: number, [lo, hi]: readonly [number, number]): boolean {
  return (h >= lo && h <= hi) || (h + 360 >= lo && h + 360 <= hi);
}

/** The base sprite of a view ('gen:sofa@side' -> 'gen:sofa'). */
export function baseOf(sprite: string): string {
  return sprite.split('@')[0] ?? sprite;
}

/** The image redrawn with its fabric in another colour (a new canvas). */
export function recolor(src: CanvasImageSource & { width: number; height: number }, sprite: string, tint: TintId): HTMLCanvasElement | null {
  const cfg = PNG_FABRIC[baseOf(sprite)];
  const canvas = document.createElement('canvas');
  canvas.width = src.width;
  canvas.height = src.height;
  const ctx = canvas.getContext('2d');
  if (!ctx || !cfg) return null;
  ctx.drawImage(src, 0, 0);
  if (cfg.from === tint) return canvas;
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = img.data;
  const fabric: number[] = [];
  for (let i = 0; i < d.length; i += 4) {
    if ((d[i + 3] ?? 0) < 128) continue;
    const [h, s, v] = hsv(d[i] ?? 0, d[i + 1] ?? 0, d[i + 2] ?? 0);
    if (s > 0.25 && v > 0.12 && inRange(h, cfg.hue)) fabric.push(i);
  }
  if (!fabric.length) return canvas;
  const lum = (i: number) => 0.3 * (d[i] ?? 0) + 0.59 * (d[i + 1] ?? 0) + 0.11 * (d[i + 2] ?? 0);
  const ls = fabric.map(lum);
  const lo = Math.min(...ls);
  const hi = Math.max(...ls);
  const ramp = [...TINTS[tint].ramp].map((ch) => hex(RAMP[ch] ?? '#808080'));
  fabric.forEach((i, k) => {
    const t = hi > lo ? ((ls[k] as number) - lo) / (hi - lo) : 0.5;
    const [r, g, b] = ramp[Math.min(4, Math.round(t * 4))] as [number, number, number];
    d[i] = r;
    d[i + 1] = g;
    d[i + 2] = b;
  });
  ctx.putImageData(img, 0, 0);
  return canvas;
}

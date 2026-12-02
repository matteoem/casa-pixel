/**
 * Pixel work behind the room's signs of life (scenes/ambience.ts), on the RGBA pixels of a
 * generated picture. Pure, so the pictures are never edited: the game makes these at load.
 */

export interface Box {
  readonly x0: number;
  readonly x1: number; // excluded
  readonly y0: number;
  readonly y1: number; // excluded
}

/**
 * A breath of wind: the pixels inside `box` move `dx` pixels sideways (what slides out of the
 * box is lost, what it leaves behind is empty). The drying rack's clothes sway this way while the
 * rack and its legs stay put.
 */
export function windShift(pixels: Uint8ClampedArray, width: number, box: Box, dx: number): Uint8ClampedArray<ArrayBuffer> {
  const out = new Uint8ClampedArray(pixels);
  for (let y = box.y0; y < box.y1; y++) {
    for (let x = box.x0; x < box.x1; x++) {
      const from = x - dx;
      const i = (y * width + x) * 4;
      if (from >= box.x0 && from < box.x1) out.set(pixels.subarray((y * width + from) * 4, (y * width + from) * 4 + 4), i);
      else out.fill(0, i, i + 4);
    }
  }
  return out;
}

/**
 * The glass of a door or window: light, nearly grey pixels (the frame is saturated wood). Gives a
 * picture of the same size with only those pixels, painted `rgb`: laid over the picture in the
 * evening, the glass shows the night without touching the generated colours (Art Bible §4).
 */
export function glassMask(pixels: Uint8ClampedArray, rgb: readonly [number, number, number]): Uint8ClampedArray<ArrayBuffer> {
  const out = new Uint8ClampedArray(pixels.length);
  for (let i = 0; i < pixels.length; i += 4) {
    const r = pixels[i]!;
    const g = pixels[i + 1]!;
    const b = pixels[i + 2]!;
    const hi = Math.max(r, g, b);
    if (pixels[i + 3]! > 0 && hi >= 170 && hi - Math.min(r, g, b) <= 60) out.set([rgb[0], rgb[1], rgb[2], 255], i);
  }
  return out;
}

/** The water of a magic portal: blue pixels (blue well above red), below `top` (the gem stays). */
export function portalWater(pixels: Uint8ClampedArray, width: number, height: number, top: number): boolean[] {
  const mask: boolean[] = new Array(width * height).fill(false);
  for (let y = top; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const r = pixels[i]!;
      const g = pixels[i + 1]!;
      const b = pixels[i + 2]!;
      mask[y * width + x] = pixels[i + 3]! > 0 && b > r + 30 && b >= g * 0.8;
    }
  }
  return mask;
}

/**
 * The swirl turned by `angle` (radians): every pixel of `mask` takes the colour found `angle`
 * back along its own ring of the mask's ellipse, so the arms of the vortex go round inside the
 * arch while everything outside the mask stays as drawn.
 */
export function swirlFrame(pixels: Uint8ClampedArray, width: number, mask: readonly boolean[], angle: number): Uint8ClampedArray<ArrayBuffer> {
  const out = new Uint8ClampedArray(pixels);
  const height = mask.length / width;
  let x0 = width;
  let x1 = -1;
  let y0 = height;
  let y1 = -1;
  mask.forEach((m, k) => {
    if (!m) return;
    const x = k % width;
    const y = Math.floor(k / width);
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    y0 = Math.min(y0, y);
    y1 = Math.max(y1, y);
  });
  if (x1 < 0) return out;
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  const rx = Math.max(1, (x1 - x0 + 1) / 2);
  const ry = Math.max(1, (y1 - y0 + 1) / 2);
  const cos = Math.cos(-angle);
  const sin = Math.sin(-angle);
  mask.forEach((m, k) => {
    if (!m) return;
    // to the unit circle, turn back, and out to the ellipse again
    const u = (k % width - cx) / rx;
    const v = (Math.floor(k / width) - cy) / ry;
    const sx = Math.round(cx + (u * cos - v * sin) * rx);
    const sy = Math.round(cy + (u * sin + v * cos) * ry);
    const s = sy * width + sx;
    if (sx >= 0 && sx < width && sy >= 0 && sy < height && mask[s]) out.set(pixels.subarray(s * 4, s * 4 + 4), k * 4);
  });
  return out;
}

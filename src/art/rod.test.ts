import { describe, expect, it } from 'vitest';
import { ROD_CELL, rodTip } from './rod';

/** A strip of two empty cells with the given opaque pixels ([cell, x, y]). */
const strip = (dots: [number, number, number][]) => {
  const w = ROD_CELL * 2;
  const px = new Uint8ClampedArray(w * ROD_CELL * 4);
  for (const [k, x, y] of dots) px[(y * w + k * ROD_CELL + x) * 4 + 3] = 255;
  return { px, w };
};

describe('rodTip', () => {
  it('is the highest pixel on her right, in the cell of that pose', () => {
    const { px, w } = strip([[1, 24, 7], [1, 25, 3], [1, 10, 0], [0, 26, 1]]);
    expect(rodTip(px, w, 1)).toEqual({ x: 25, y: 3 }); // her hair at x 10 is higher, but on the left
  });

  it('is null when the pose has nothing on her right', () => {
    const { px, w } = strip([[0, 5, 5]]);
    expect(rodTip(px, w, 0)).toBeNull();
  });
});

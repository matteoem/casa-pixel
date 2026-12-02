import { describe, expect, it } from 'vitest';
import { breathOut } from './breath';

/** A 2-pixel-wide frame whose every pixel carries its row number (alpha 255). */
const frame = (h: number) => {
  const px = new Uint8ClampedArray(2 * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < 2; x++) px.set([y, y, y, 255], (y * 2 + x) * 4);
  return px;
};
const rowOf = (px: Uint8ClampedArray, y: number) => [...px.slice(y * 8, y * 8 + 4)];

describe('breathOut', () => {
  it('sinks the rows down to the shoulders by one pixel and leaves the top row empty', () => {
    const out = breathOut(frame(8), 2, 8, 3);
    expect(rowOf(out, 0)).toEqual([0, 0, 0, 0]);
    expect(rowOf(out, 1)).toEqual([0, 0, 0, 255]);
    expect(rowOf(out, 4)).toEqual([3, 3, 3, 255]);
  });

  it('keeps the waist and the legs where they are, so the feet stay on the ground', () => {
    const out = breathOut(frame(8), 2, 8, 3);
    for (let y = 5; y < 8; y++) expect(rowOf(out, y)).toEqual([y, y, y, 255]);
  });

  it('does not touch the frame it was given', () => {
    const px = frame(8);
    breathOut(px, 2, 8, 3);
    expect(rowOf(px, 0)).toEqual([0, 0, 0, 255]);
  });
});

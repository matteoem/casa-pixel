import { describe, expect, it } from 'vitest';
import { glassMask, swirlFrame, windShift } from './ambient';

/** A width x height picture whose pixel at (x, y) is [x, y, 0, 255]. */
const picture = (w: number, h: number) => {
  const px = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) px.set([x, y, 0, 255], (y * w + x) * 4);
  return px;
};
const at = (px: Uint8ClampedArray, w: number, x: number, y: number) => [...px.slice((y * w + x) * 4, (y * w + x) * 4 + 4)];

describe('windShift', () => {
  it('moves what is inside the box sideways, and only that', () => {
    const out = windShift(picture(6, 3), 6, { x0: 1, x1: 5, y0: 1, y1: 3 }, 1);
    expect(at(out, 6, 2, 1)).toEqual([1, 1, 0, 255]); // came from the left
    expect(at(out, 6, 1, 1)).toEqual([0, 0, 0, 0]); // left behind: empty
    expect(at(out, 6, 3, 0)).toEqual([3, 0, 0, 255]); // above the box: still
    expect(at(out, 6, 5, 2)).toEqual([5, 2, 0, 255]); // right of the box (a leg): still
  });
});

describe('glassMask', () => {
  it('keeps the light grey glass, painted, and drops the wood and the empty pixels', () => {
    const px = new Uint8ClampedArray([230, 225, 215, 255, 184, 112, 60, 255, 240, 240, 240, 0]);
    const out = glassMask(px, [35, 44, 88]);
    expect([...out.slice(0, 4)]).toEqual([35, 44, 88, 255]);
    expect([...out.slice(4, 8)]).toEqual([0, 0, 0, 0]);
    expect([...out.slice(8, 12)]).toEqual([0, 0, 0, 0]);
  });
});

describe('swirlFrame', () => {
  // a 5x5 picture whose middle 3x3 is the water (each pixel tagged with its own position)
  const w = 5;
  const px = picture(w, w);
  const mask = Array.from({ length: w * w }, (_, k) => k % w >= 1 && k % w <= 3 && Math.floor(k / w) >= 1 && Math.floor(k / w) <= 3);

  it('turned by nothing, nothing changes', () => {
    expect([...swirlFrame(px, w, mask, 0)]).toEqual([...px]);
  });

  it('turns the water round its centre and leaves the stone around it as drawn', () => {
    const out = swirlFrame(px, w, mask, Math.PI); // half a turn: each water pixel takes its opposite
    expect(at(out, w, 1, 1)).toEqual([3, 3, 0, 255]);
    expect(at(out, w, 2, 2)).toEqual([2, 2, 0, 255]);
    expect(at(out, w, 0, 0)).toEqual([0, 0, 0, 255]);
    expect(at(out, w, 4, 2)).toEqual([4, 2, 0, 255]);
  });
});

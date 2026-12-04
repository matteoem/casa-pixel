import { describe, expect, it } from 'vitest';
import { LAKE_MAP } from '../content/lake';
import { groundAt, paintLake, SURE } from './lakeGround';

describe('the painted ground of the lake', () => {
  it('the borders are round and wobble, but the middle of every tile is its own ground: what she sees is where she walks', () => {
    const inner = SURE;
    expect(15 - 2 * inner).toBeGreaterThanOrEqual(5);
    for (let ty = 0; ty < LAKE_MAP.length; ty++)
      for (let tx = 0; tx < LAKE_MAP[0]!.length; tx++)
        for (const [ix, iy] of [[inner, inner], [15 - inner, inner], [inner, 15 - inner], [15 - inner, 15 - inner], [8, 8]] as const)
          expect(groundAt(LAKE_MAP, tx * 16 + ix, ty * 16 + iy), `${tx},${ty}`).toBe(LAKE_MAP[ty]![tx]);
  });

  it('every pixel painted, the same every time', () => {
    const small = ['TTTTT', 'TgpgT', 'TwwsT', 'TTTTT'];
    const a = paintLake(small);
    const b = paintLake(small);
    expect([a.w, a.h]).toEqual([80, 64]);
    for (let i = 3; i < a.data.length; i += 4) expect(a.data[i]).toBe(255);
    expect(a.data).toEqual(b.data);
  });
});

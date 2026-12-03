import { describe, expect, it } from 'vitest';
import { pedestalDx, pedestalDy } from './rooms';

describe('a trophy on its pedestal', () => {
  // bug: trophies were drawn from the pedestal's left edge, so the narrow ones leaned left
  // (measured in the cave: 12 px wide -2, 10 px -3, 14 px -1)
  it('stands in the middle of the 16 px pedestal, whatever its width', () => {
    expect(pedestalDx(12)).toBe(2);
    expect(pedestalDx(10)).toBe(3);
    expect(pedestalDx(14)).toBe(1);
    expect(pedestalDx(16)).toBe(0);
  });
  it('an odd width cannot be exact: half a pixel at most, never off the pedestal', () => {
    expect(Math.abs(8 - (pedestalDx(15) + 15 / 2))).toBeLessThanOrEqual(0.5);
    expect(pedestalDx(18)).toBe(-1);
  });
  it('stands on the middle of the top face, not on its back edge (it looked like floating)', () => {
    // the pedestal is 20 px tall, drawn from the tile's bottom: row r of it is (20 - r) px up
    const row = (dy: number) => 20 + dy;
    expect(row(pedestalDy(false))).toBeGreaterThanOrEqual(6);
    expect(row(pedestalDy(false))).toBeLessThanOrEqual(8);
    expect(row(pedestalDy(true))).toBeGreaterThanOrEqual(5);
    expect(row(pedestalDy(true))).toBeLessThanOrEqual(6);
  });
});

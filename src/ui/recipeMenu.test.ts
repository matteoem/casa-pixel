import { describe, expect, it } from 'vitest';
import { gridMove } from './recipeMenu';

// 10 recipes in rows of 4 (0-3, 4-7, 8-9) and the quick button (index 10)
const move = (sel: number, k: 'left' | 'right' | 'up' | 'down') => gridMove(sel, k, 10, 4, true);

describe('moving in the recipe grid', () => {
  it('left and right stay in the row: the end of a row never jumps to the quick button', () => {
    expect(move(3, 'right')).toBe(3);
    expect(move(9, 'right')).toBe(9);
    expect(move(4, 'left')).toBe(4);
    expect(move(5, 'right')).toBe(6);
  });
  it('down goes to the row below, also when it is shorter; from the last row, to the quick button', () => {
    expect(move(1, 'down')).toBe(5);
    expect(move(7, 'down')).toBe(9);
    expect(move(9, 'down')).toBe(10);
    expect(move(10, 'down')).toBe(10);
  });
  it('up from the quick button goes back to the last row', () => {
    expect(move(10, 'up')).toBe(8);
    expect(move(5, 'up')).toBe(1);
  });
});

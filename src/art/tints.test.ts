import { describe, expect, it } from 'vitest';
import { FURNITURE } from './furniture';
import { hasSprite } from './sprites';
import { TINTABLE, TINTS, tintGrid } from './tints';

describe('fabric colours', () => {
  it('every tint is a full 5-tone ramp of the palette', () => {
    for (const t of Object.values(TINTS)) expect(t.ramp).toHaveLength(5);
  });

  it('a blue rug: the wine wool becomes blue, gold and outline stay', () => {
    const rug = FURNITURE.rug;
    const blue = tintGrid('rug', rug, 'blu');
    const chars = new Set(blue.rows.join(''));
    for (const c of '67890') expect(chars.has(c)).toBe(false);
    const gold = (g: typeof rug) => g.rows.join('').split('').filter((c) => 'hjkl'.includes(c)).length;
    expect(gold(blue)).toBe(gold(rug));
  });

  it('its own colour, or a piece that is not tintable, comes back unchanged', () => {
    expect(tintGrid('rug', FURNITURE.rug, 'vino')).toBe(FURNITURE.rug);
    expect(tintGrid('fridge', FURNITURE.fridge, 'blu')).toBe(FURNITURE.fridge);
  });

  it('every tintable piece exists', () => {
    for (const k of Object.keys(TINTABLE)) expect(k.startsWith('gen:') ? hasSprite('furniture', k.slice(4)) : k in FURNITURE, k).toBe(true);
  });
});

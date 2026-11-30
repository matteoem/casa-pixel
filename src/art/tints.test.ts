import { describe, expect, it } from 'vitest';
import { FURNITURE } from './furniture';
import { TINTABLE, TINTS, tintGrid } from './tints';

describe('fabric colours', () => {
  it('every tint is a full 5-tone ramp of the palette', () => {
    for (const t of Object.values(TINTS)) expect(t.ramp).toHaveLength(5);
  });

  it('a red sofa: the green velvet becomes wine, wood and outline stay', () => {
    const sofa = FURNITURE.sofa;
    const red = tintGrid('sofa', sofa, 'vino');
    const chars = new Set(red.rows.join(''));
    for (const c of '12345') expect(chars.has(c)).toBe(false);
    expect(red.rows.join('').length).toBe(sofa.rows.join('').length);
    // the wooden feet are untouched
    expect(red.rows.join('').split('').filter((c) => 'qwerty'.includes(c)).length).toBe(sofa.rows.join('').split('').filter((c) => 'qwerty'.includes(c)).length);
  });

  it('its own colour, or a piece that is not tintable, comes back unchanged', () => {
    expect(tintGrid('sofa', FURNITURE.sofa, 'verde')).toBe(FURNITURE.sofa);
    expect(tintGrid('fridge', FURNITURE.fridge, 'blu')).toBe(FURNITURE.fridge);
  });

  it('every tintable piece exists', () => {
    for (const k of Object.keys(TINTABLE)) expect(k in FURNITURE, k).toBe(true);
  });
});

import { describe, expect, it } from 'vitest';
import { FURNITURE } from './furniture';
import { hasSprite } from './sprites';
import { PNG_FABRIC } from './pngTint';
import { TINTABLE, TINTS, tintGrid } from './tints';

describe('fabric colours', () => {
  it('every tint is a full 5-tone ramp of the palette', () => {
    for (const t of Object.values(TINTS)) expect(t.ramp).toHaveLength(5);
  });

  it('every fabric that can change colour has its recolouring settings, starting from the same colour', () => {
    for (const [k, from] of Object.entries(TINTABLE)) if (k.startsWith('gen:')) expect(PNG_FABRIC[k]?.from, k).toBe(from);
  });

  it('its own colour, or a piece that is not tintable, comes back unchanged', () => {
    expect(tintGrid('fridge', FURNITURE.fridge, 'blu')).toBe(FURNITURE.fridge);
  });

  it('every tintable piece exists', () => {
    for (const k of Object.keys(TINTABLE)) expect(k.startsWith('gen:') ? hasSprite('furniture', k.slice(4)) : k in FURNITURE, k).toBe(true);
  });
});

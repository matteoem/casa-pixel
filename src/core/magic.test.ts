import { describe, expect, it } from 'vitest';
import { newState, type GameState } from './state';
import { migrate } from './saves';
import { antGift, backpack, canSprinkle, eatPortion, MAGIC_COST, sprinkle } from './magic';

const withMagic = (dust: number, portions = 0, gifted = false): GameState => ({ ...newState(), magic: { dust, portions, gifted } });

describe('the magic dish', () => {
  it('needs four pinches of dust (10/12 balance check: three left her +5 a day with nothing to spend them on)', () => {
    expect(MAGIC_COST).toBe(4);
    expect(canSprinkle(withMagic(3))).toBe(false);
    expect(canSprinkle(withMagic(4))).toBe(true);
    expect(sprinkle(withMagic(3))).toBeNull();
  });
  it('four pinches make one portion: one dish, one trip (no bonus for a perfect dish)', () => {
    expect(sprinkle(withMagic(5, 1))!.magic).toMatchObject({ dust: 1, portions: 2 });
    expect(sprinkle(withMagic(4))!.magic).toMatchObject({ dust: 0, portions: 1 });
  });
});

describe('a portion', () => {
  it('eaten: one less; none left, nothing to eat', () => {
    expect(eatPortion(withMagic(0, 2))!.magic.portions).toBe(1);
    expect(eatPortion(withMagic(4, 0))).toBeNull();
  });
});

describe("the ant's gift", () => {
  it('once, when she has her first pinch: one portion to see the museum', () => {
    expect(antGift(withMagic(0))).toBeNull();
    const g = antGift(withMagic(1))!;
    expect(g.magic).toMatchObject({ dust: 1, portions: 1, gifted: true });
    expect(antGift(g)).toBeNull();
  });
});

describe('the Zaino', () => {
  it('what she carries, the empty ones left out, always in the same order', () => {
    expect(backpack(newState(), 0)).toEqual([]);
    const s = { ...withMagic(2, 3), fishTickets: 1 };
    expect(backpack(s, 2)).toEqual([
      { id: 'porzione', count: 3 },
      { id: 'polvere', count: 2 },
      { id: 'biglietto', count: 1 },
      { id: 'jolly', count: 2 },
    ]);
    expect(backpack(withMagic(1), 0)).toEqual([{ id: 'polvere', count: 1 }]);
  });
  it('the materials of the Prato Alto, after the dust, in their order', () => {
    const s = { ...withMagic(1), colony: { ...newState().colony, mats: { twig: 2, seed: 1 } } };
    expect(backpack(s, 0)).toEqual([
      { id: 'polvere', count: 1 },
      { id: 'seed', count: 1 },
      { id: 'twig', count: 2 },
    ]);
  });
  it('the parts of the boat found and not fitted yet, after the materials', () => {
    const s = { ...withMagic(1), boat: { ...newState().boat, parts: ['wax', 'planks'] as const } };
    expect(backpack(s, 0)).toEqual([
      { id: 'polvere', count: 1 },
      { id: 'planks', count: 1 },
      { id: 'wax', count: 1 },
    ]);
  });
});

describe('older saves', () => {
  it('open with the ant still to come', () => {
    const { magic: _m, ...old } = newState();
    expect(migrate(old).magic).toEqual({ dust: 0, portions: 0, gifted: false });
    expect(migrate({ ...old, magic: { dust: 2, portions: 0 } }).magic).toEqual({ dust: 2, portions: 0, gifted: false });
  });
});

import { describe, expect, it } from 'vitest';
import { newState, type GameState } from './state';
import { migrate } from './saves';
import { antGift, backpack, canSprinkle, eatPortion, MAGIC_COST, sprinkle } from './magic';

const withMagic = (dust: number, portions = 0, gifted = false): GameState => ({ ...newState(), magic: { dust, portions, gifted } });

describe('the magic dish', () => {
  it('needs three pinches of dust', () => {
    expect(MAGIC_COST).toBe(3);
    expect(canSprinkle(withMagic(2))).toBe(false);
    expect(canSprinkle(withMagic(3))).toBe(true);
    expect(sprinkle(withMagic(2), 3)).toBeNull();
  });
  it('three pinches make three portions, four with a perfect dish', () => {
    const ok = sprinkle(withMagic(5, 1), 2)!;
    expect(ok.portions).toBe(3);
    expect(ok.state.magic).toMatchObject({ dust: 2, portions: 4 });
    const best = sprinkle(withMagic(3), 3)!;
    expect(best.portions).toBe(4);
    expect(best.state.magic).toMatchObject({ dust: 0, portions: 4 });
    expect(sprinkle(withMagic(3), 1)!.portions).toBe(3);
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
});

describe('older saves', () => {
  it('open with the ant still to come', () => {
    const { magic: _m, ...old } = newState();
    expect(migrate(old).magic).toEqual({ dust: 0, portions: 0, gifted: false });
    expect(migrate({ ...old, magic: { dust: 2, portions: 0 } }).magic).toEqual({ dust: 2, portions: 0, gifted: false });
  });
});

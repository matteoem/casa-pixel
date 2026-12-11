import { describe, expect, it } from 'vitest';
import { QUEEN_WARES } from '../content/queenShop';
import { buyFromQueen, queenOffer, QUEEN_OFFER } from './queenShop';
import { newState, type GameState } from './state';

const day = (d: number) => new Date(2026, 11, d, 12);
const rich = (colony: Partial<GameState['colony']> = {}): GameState => ({
  ...newState(),
  coins: 1000,
  magic: { dust: 99, portions: 0, gifted: true },
  colony: { ...newState().colony, stage: 5, mats: { seed: 20, dew: 20, petal: 20, crumb: 20, twig: 20, resin: 20 }, ...colony },
});

describe('the queen sells furniture for the house, made by the ants (decided 10/12)', () => {
  it('a catalog of 8: coins 100-160, 3 materials and 3 pinches each', () => {
    expect(QUEEN_WARES).toHaveLength(8);
    for (const w of QUEEN_WARES) {
      expect(w.coins).toBeGreaterThanOrEqual(100);
      expect(w.coins).toBeLessThanOrEqual(160);
      expect(Object.values(w.mats).reduce((a, b) => a + (b ?? 0), 0)).toBe(3);
      expect(w.dust).toBe(3);
    }
  });

  it(`${QUEEN_OFFER} pieces a week: the same all week (Monday to Sunday), others the week after`, () => {
    const s = rich();
    const mon = queenOffer(s, day(14)).map((w) => w.id); // Monday 14/12
    expect(mon).toHaveLength(2);
    expect(queenOffer(s, day(20)).map((w) => w.id)).toEqual(mon); // Sunday 20/12
    const weeks = [7, 14, 21, 28].map((d) => queenOffer(s, day(d)).map((w) => w.id).join());
    expect(new Set(weeks).size).toBeGreaterThan(1);
  });

  it('nothing before the queen is back', () => {
    expect(queenOffer(rich({ stage: 4 }), day(14))).toEqual([]);
  });

  it('bought: coins, materials and dust paid, the piece in the backpack, never offered again', () => {
    const s = rich();
    const w = queenOffer(s, day(14))[0]!;
    const r = buyFromQueen(s, w.id, day(14))!;
    expect(r.coins).toBe(1000 - w.coins);
    expect(r.magic.dust).toBe(96);
    for (const [m, n] of Object.entries(w.mats)) expect(r.colony.mats[m]).toBe(20 - n!);
    expect(r.home!.backpack.some((b) => b.uid === `regina:${w.id}`)).toBe(true);
    expect(r.colony.shop.bought).toEqual([w.id]);
    expect(queenOffer(r, day(14)).some((x) => x.id === w.id)).toBe(false);
    expect(buyFromQueen(r, w.id, day(14))).toBeNull();
  });

  it('two a week means two: once one is bought, only the other is left until Monday', () => {
    const s = rich();
    const [a, b] = queenOffer(s, day(14));
    const r = buyFromQueen(s, a!.id, day(15))!;
    expect(queenOffer(r, day(16)).map((w) => w.id)).toEqual([b!.id]);
    const r2 = buyFromQueen(r, b!.id, day(16))!;
    expect(queenOffer(r2, day(20))).toEqual([]);
    expect(queenOffer(r2, day(21))).toHaveLength(2); // the next Monday
  });

  it('refused: not on offer this week, or something missing', () => {
    const s = rich();
    const off = QUEEN_WARES.find((w) => !queenOffer(s, day(14)).some((x) => x.id === w.id))!;
    expect(buyFromQueen(s, off.id, day(14))).toBeNull();
    const w = queenOffer(s, day(14))[0]!;
    expect(buyFromQueen({ ...s, coins: w.coins - 1 }, w.id, day(14))).toBeNull();
    expect(buyFromQueen({ ...s, magic: { dust: 2, portions: 0, gifted: true } }, w.id, day(14))).toBeNull();
    expect(buyFromQueen({ ...s, colony: { ...s.colony, mats: {} } }, w.id, day(14))).toBeNull();
  });

  it('the free pick won at "Elegante": one piece of the week for nothing, once', () => {
    const s = { ...rich({ freePick: true }), coins: 0, magic: { dust: 0, portions: 0, gifted: true } };
    const w = queenOffer(s, day(14))[0]!;
    const r = buyFromQueen({ ...s, colony: { ...s.colony, mats: {} } }, w.id, day(14), true)!;
    expect(r.coins).toBe(0);
    expect(r.colony.freePick).toBe(false);
    expect(buyFromQueen(rich(), w.id, day(14), true)).toBeNull(); // no free pick won
  });

  it('when she has bought them all, the shop is empty', () => {
    expect(queenOffer(rich({ shop: { week: null, bought: QUEEN_WARES.map((w) => w.id), thisWeek: [] } }), day(14))).toEqual([]);
  });
});

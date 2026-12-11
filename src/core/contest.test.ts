import { describe, expect, it } from 'vitest';
import { CRAFTS } from '../content/crafting';
import { contestOver, craft, guestRoomScore, judge, TIERS } from './contest';
import { newState, type GameState } from './state';
import type { PlacedItem } from './home';

const day = (d: number) => new Date(2026, 11, d, 12);
const rich = (crafted: string[] = []): GameState => ({
  ...newState(),
  magic: { dust: 99, portions: 0, gifted: true },
  colony: { ...newState().colony, stage: 5, crafted, mats: { seed: 50, dew: 50, petal: 50, crumb: 50, twig: 50, resin: 50 } },
});
const placed = (ids: string[], extra: string[] = []): PlacedItem[] => [
  ...ids.map((id, i) => ({ uid: `craft:${id}`, sprite: CRAFTS.find((c) => c.id === id)!.sprite, room: 'coloniaOspiti' as const, x: 1 + i, y: 3 })),
  ...extra.map((sprite, i) => ({ uid: `${sprite}#${i}`, sprite: sprite as `gen:${string}`, room: 'coloniaOspiti' as const, x: 1 + i, y: 5 })),
];
const theme = (t: string) => CRAFTS.filter((c) => c.theme === t).map((c) => c.id);
const withRoom = (items: PlacedItem[], s = rich()): GameState => ({ ...s, home: { placed: items, backpack: [], known: [] } });

describe('the nine pieces for the guest room (decided 10/12)', () => {
  it('three themes of three, each 4-7 materials and 2 pinches, about 50 materials in all', () => {
    expect(CRAFTS).toHaveLength(9);
    for (const t of ['funghi', 'fiori', 'rugiada']) expect(theme(t)).toHaveLength(3);
    for (const c of CRAFTS) {
      const n = Object.values(c.mats).reduce((a, b) => a + (b ?? 0), 0);
      expect(n).toBeGreaterThanOrEqual(4);
      expect(n).toBeLessThanOrEqual(7);
      expect(c.dust).toBe(2);
    }
    const all = CRAFTS.reduce((a, c) => a + Object.values(c.mats).reduce((x, y) => x + (y ?? 0), 0), 0);
    expect(all).toBeGreaterThanOrEqual(45);
    expect(all).toBeLessThanOrEqual(55);
  });

  it('built with materials and dust: paid, in the backpack, once only', () => {
    const c = CRAFTS[0]!;
    const s = craft(rich(), c.id)!;
    expect(s.magic.dust).toBe(97);
    for (const [m, n] of Object.entries(c.mats)) expect(s.colony.mats[m as keyof typeof c.mats]).toBe(50 - n!);
    expect(s.colony.crafted).toEqual([c.id]);
    expect(s.home!.backpack).toEqual([{ uid: `craft:${c.id}`, sprite: c.sprite }]);
    expect(craft(s, c.id)).toBeNull();
  });

  it('refused without the materials, the dust, or before the queen is back', () => {
    const c = CRAFTS[0]!;
    expect(craft({ ...rich(), colony: { ...rich().colony, mats: {} } }, c.id)).toBeNull();
    expect(craft({ ...rich(), magic: { dust: 1, portions: 0, gifted: true } }, c.id)).toBeNull();
    expect(craft({ ...rich(), colony: { ...rich().colony, stage: 4 } }, c.id)).toBeNull();
  });
});

describe('the hidden score of the guest room', () => {
  it('empty: nothing; each piece worth its materials; a whole theme earns a bonus, two of a theme a small one', () => {
    expect(guestRoomScore(withRoom([]))).toBe(0);
    const one = guestRoomScore(withRoom(placed([theme('funghi')[0]!])));
    expect(one).toBeGreaterThan(0);
    const pair = guestRoomScore(withRoom(placed(theme('funghi').slice(0, 2))));
    const set = guestRoomScore(withRoom(placed(theme('funghi'))));
    const sum = (ids: string[]) => ids.reduce((a, id) => a + Object.values(CRAFTS.find((c) => c.id === id)!.mats).reduce((x, y) => x + (y ?? 0), 0), 0);
    expect(pair).toBeGreaterThan(sum(theme('funghi').slice(0, 2)));
    expect(set - sum(theme('funghi'))).toBeGreaterThan(pair - sum(theme('funghi').slice(0, 2)));
  });

  it('things from the house crowd it: each one costs points', () => {
    const clean = guestRoomScore(withRoom(placed(theme('fiori'))));
    expect(guestRoomScore(withRoom(placed(theme('fiori'), ['gen:cactus', 'gen:sideTable'])))).toBeLessThan(clean);
  });

  it('only what stands in the guest room counts', () => {
    const elsewhere = placed(theme('fiori')).map((p) => ({ ...p, room: 'salone' as const }));
    expect(guestRoomScore(withRoom(elsewhere))).toBe(0);
  });
});

describe('the queen judges, at most once a real day', () => {
  it('four tiers, the last one only with all nine pieces', () => {
    expect(TIERS.map((t) => t.name)).toEqual(['Carina', 'Elegante', 'Regale', 'Degna di una regina']);
    const all = guestRoomScore(withRoom(placed(CRAFTS.map((c) => c.id))));
    const eight = guestRoomScore(withRoom(placed(CRAFTS.slice(0, 8).map((c) => c.id))));
    expect(all).toBeGreaterThanOrEqual(TIERS[3]!.min);
    expect(eight).toBeLessThan(TIERS[3]!.min);
  });

  it('two pieces are "Carina"; one whole theme reaches "Elegante"', () => {
    expect(judge(withRoom(placed(theme('funghi').slice(0, 2))), day(10))!.tier).toBe(1);
    expect(judge(withRoom(placed(theme('funghi'))), day(10))!.tier).toBe(2);
  });

  it('a new tier gives its prize once: coins, a free pick from her shop, coins, the trophy piece', () => {
    let s = withRoom(placed(theme('funghi').slice(0, 2)), { ...rich(), coins: 0 });
    let r = judge(s, day(10))!;
    expect(r.newTier).toBe(true);
    expect(r.state.coins).toBe(50);
    s = { ...r.state, home: withRoom(placed(theme('funghi'))).home };
    expect(judge(s, day(10))).toBeNull(); // once a day
    r = judge(s, day(11))!;
    expect(r.tier).toBe(2);
    expect(r.state.colony.freePick).toBe(true);
    const again = judge(r.state, day(12))!;
    expect(again.newTier).toBe(false);
    expect(again.state.coins).toBe(r.state.coins);
  });

  it('the top tier: the exclusive piece in the backpack (the trophy is checked by trophies.ts)', () => {
    const r = judge(withRoom(placed(CRAFTS.map((c) => c.id))), day(10))!;
    expect(r.tier).toBe(4);
    expect(r.state.colony.tier).toBe(4);
    expect(r.state.home!.backpack.some((b) => b.uid === 'regina:trono')).toBe(true);
  });

  it('a worse room never takes a tier away', () => {
    const r = judge(withRoom(placed(theme('funghi'))), day(10))!;
    const worse = judge({ ...r.state, home: withRoom([]).home }, day(11))!;
    expect(worse.tier).toBe(0);
    expect(worse.state.colony.tier).toBe(2);
  });

  it('the contest ends at the top tier (decided 11/12): no more judging, no prize to farm', () => {
    const top = judge(withRoom(placed(CRAFTS.map((c) => c.id))), day(10))!;
    expect(contestOver(top.state)).toBe(true);
    expect(contestOver(rich())).toBe(false);
    expect(judge(top.state, day(11))).toBeNull();
  });

  it('not before the queen is back', () => {
    expect(judge(withRoom(placed(theme('funghi')), { ...rich(), colony: { ...rich().colony, stage: 4 } }), day(10))).toBeNull();
  });
});

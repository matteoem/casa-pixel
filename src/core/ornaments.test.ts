import { describe, expect, it } from 'vitest';
import { homeOf } from './home';
import { migrate } from './saves';
import { bendChain, CHAIN_LENGTH, CHAIN_LINK, claimSpecial, claimTree, inBox, ORNAMENTS, place, placedOf, specialOn, specialsView, takeOff, TREE_SPRITE } from './ornaments';
import { newState, type GameState } from './state';
import { dayKey } from './time';
import { ROOMS } from '../world/rooms';

const dec = (d: number, h = 18) => new Date(2026, 11, d, h);
/** that real day is a full day (10 quizzes + a scheda: recorded in streakDays) */
const full = (s: GameState, ...at: Date[]): GameState => ({ ...s, streakDays: [...s.streakDays, ...at.map(dayKey)] });
const withTree = (s: GameState, at = dec(1)): GameState => {
  const r = claimTree(s, at);
  if (!r) throw new Error('the tree should be there');
  return r;
};
const PHOTOS = ['mare', 'neve', 'compleanno'];

describe('the tree to decorate', () => {
  it('23 ornaments with no repeated id; the garlands are chains', () => {
    expect(ORNAMENTS).toHaveLength(23);
    expect(new Set(ORNAMENTS.map((o) => o.id)).size).toBe(23);
    for (const o of ORNAMENTS) expect(Boolean(CHAIN_LENGTH[o.id]), o.id).toBe(o.kind === 'band');
  });

  it('is the special of the 1st of December, free, and waits for her any day of the season', () => {
    expect(specialsView(newState(), new Date(2026, 10, 30, 18)).tree).toBe('none');
    expect(specialsView(newState(), dec(1)).tree).toBe('ready');
    expect(specialsView(newState(), dec(9)).tree).toBe('ready');
    expect(specialsView(newState(), new Date(2027, 0, 3, 18)).tree).toBe('ready');
    const s = withTree(newState(), dec(9));
    expect(specialsView(s, dec(9)).tree).toBe('claimed');
    expect(claimTree(s, dec(9))).toBeNull();
  });

  it('the tree goes into the backpack as a piece of furniture', () => {
    const s = withTree(newState());
    expect(homeOf(s.home, ROOMS).backpack.map((p) => p.sprite)).toEqual([TREE_SPRITE]);
  });
});

describe('the specials (2-24 December)', () => {
  it("today's special opens with a full day, and only with the tree", () => {
    expect(specialsView(withTree(newState()), dec(5)).days[3]).toBe('today');
    expect(specialsView(withTree(full(newState(), dec(5))), dec(5)).days[3]).toBe('ready');
    // no tree yet: first the tree
    expect(specialsView(full(newState(), dec(5)), dec(5)).days[3]).toBe('today');
    expect(claimSpecial(full(newState(), dec(5)), dec(5), PHOTOS)).toBeNull();
  });

  it('claimed once; the days before not taken are missed, the next ones to come', () => {
    const s0 = withTree(full(newState(), dec(5)));
    const r = claimSpecial(s0, dec(5), PHOTOS);
    if (!r) throw new Error('should claim');
    expect(r.state.tree.owned).toContain(r.ornament.id);
    const v = specialsView(r.state, dec(5));
    expect(v.days[3]).toBe('claimed');
    expect(v.days[2]).toBe('missed');
    expect(v.days[4]).toBe('future');
    expect(claimSpecial(r.state, dec(5), PHOTOS)).toBeNull();
  });

  it('never the same ornament twice, and every photo comes out playing every day', () => {
    let s = withTree(newState());
    for (let d = 2; d <= 24; d++) {
      const r = claimSpecial(full(s, dec(d)), dec(d), PHOTOS);
      if (!r) throw new Error(`day ${d} should claim`);
      s = r.state;
    }
    expect(s.tree.owned).toHaveLength(23);
    expect(new Set(s.tree.owned).size).toBe(23);
    for (const p of PHOTOS) expect(s.tree.owned).toContain(`foto:${p}`);
  });

  it('the photos are the legendary ones', () => {
    let s = withTree(newState());
    let photo = null;
    for (let d = 2; d <= 24 && !photo; d++) {
      const r = claimSpecial(full(s, dec(d)), dec(d), PHOTOS);
      if (!r) throw new Error('should claim');
      s = r.state;
      if (r.ornament.photo) photo = r.ornament;
    }
    expect(photo?.rarity).toBe('leggendaria');
  });

  it('a photo is never lost: the ones left after the 24th come with the next full days', () => {
    // only the last two days played: three photos, two days
    let s = withTree(newState());
    for (const d of [23, 24]) {
      const r = claimSpecial(full(s, dec(d)), dec(d), PHOTOS);
      if (!r) throw new Error('should claim');
      expect(r.ornament.photo).toBe(true);
      s = r.state;
    }
    expect(specialsView(s, dec(27), PHOTOS).leftover).toBe('waiting');
    s = full(s, dec(27));
    expect(specialsView(s, dec(27), PHOTOS).leftover).toBe('ready');
    const r = claimSpecial(s, dec(27), PHOTOS);
    expect(r?.ornament.photo).toBe(true);
    if (!r) return;
    expect(specialsView(r.state, dec(27), PHOTOS).leftover).toBe('none');
    // after the 24th only the photos: nothing else to draw
    expect(claimSpecial(full(r.state, dec(28)), dec(28), PHOTOS)).toBeNull();
  });

  it('even after Epiphany: a photo still missing comes with a full day', () => {
    const feb = new Date(2027, 1, 10, 18);
    const s = full(withTree(newState()), feb);
    expect(specialsView(s, feb, PHOTOS).leftover).toBe('ready');
    expect(claimSpecial(s, feb, PHOTOS)?.ornament.id).toBe('foto:mare');
    expect(specialsView(s, feb, []).leftover).toBe('none');
  });

  it('which ornament came on a day', () => {
    const s0 = withTree(full(newState(), dec(5)));
    const r = claimSpecial(s0, dec(5), PHOTOS)!;
    expect(specialOn(r.state, '2026-12-05')).toBe(r.ornament.id);
    expect(specialOn(r.state, '2026-12-06')).toBeNull();
  });

  it('the same day draws the same ornament (fixed for each date)', () => {
    const s = withTree(full(newState(), dec(7)));
    expect(claimSpecial(s, dec(7), PHOTOS)?.ornament.id).toBe(claimSpecial(s, dec(7), PHOTOS)?.ornament.id);
  });
});

describe('decorating: anywhere on the branches', () => {
  // a stand-in tree: the branches are a triangle, wider going down
  const onTree = (x: number, y: number) => y > 0.05 && y < 0.9 && Math.abs(x - 0.5) < y * 0.5;
  const owning = (...ids: string[]): GameState => {
    const s = withTree(newState());
    return { ...s, tree: { ...s.tree, owned: ids } };
  };
  const dist = (a: readonly [number, number], b: readonly [number, number]) => Math.hypot(a[0] - b[0], (a[1] - b[1]) * 1.5);

  it('exactly where she touched, on the branches only', () => {
    const s = place(owning('pallinaRossa'), 'pallinaRossa', 0.42, 0.6, onTree)!;
    expect(s.tree.placed).toEqual([{ id: 'pallinaRossa', x: 0.42, y: 0.6 }]);
    expect(place(owning('pallinaRossa'), 'pallinaRossa', 0.05, 0.2, onTree)).toBeNull();
    // the tip too can go anywhere (even crooked)
    expect(place(owning('stella'), 'stella', 0.6, 0.5, onTree)).not.toBeNull();
  });

  it('only what she owns', () => {
    expect(place(owning(), 'pallinaRossa', 0.5, 0.5, onTree)).toBeNull();
  });

  it('moved: it goes where she drops it, and on top of the others', () => {
    let s = owning('pallinaRossa', 'pallinaBlu');
    s = place(s, 'pallinaRossa', 0.5, 0.5, onTree)!;
    s = place(s, 'pallinaBlu', 0.5, 0.52, onTree)!;
    s = place(s, 'pallinaRossa', 0.45, 0.7, onTree)!;
    expect(s.tree.placed.map((p) => p.id)).toEqual(['pallinaBlu', 'pallinaRossa']);
    expect(placedOf(s, 'pallinaRossa')).toMatchObject({ x: 0.45, y: 0.7 });
  });

  it('taken off: back in the box, nothing lost', () => {
    const s = place(owning('pallinaRossa', 'cuore'), 'pallinaRossa', 0.5, 0.5, onTree)!;
    expect(inBox(s)).toEqual(['cuore']);
    expect(inBox(takeOff(s, 'pallinaRossa'))).toEqual(['pallinaRossa', 'cuore']);
  });

  it('a garland is laid straight and level where she touched, then bent link by link', () => {
    let s = place(owning('lucine'), 'lucine', 0.5, 0.6, onTree)!;
    const chain = placedOf(s, 'lucine')!.chain!;
    expect(chain).toHaveLength(CHAIN_LENGTH.lucine!);
    for (const [, y] of chain) expect(y).toBe(0.6);
    s = bendChain(s, 'lucine', 0, 0.3, 0.3);
    const bent = placedOf(s, 'lucine')!.chain!;
    expect(bent[0]).toEqual([0.3, 0.3]);
    for (let i = 1; i < bent.length; i++) expect(dist(bent[i - 1]!, bent[i]!)).toBeLessThanOrEqual(CHAIN_LINK + 1e-9);
    // the far end is pulled too
    expect(bent[bent.length - 1]![1]).toBeLessThan(0.6);
  });

  it('a bent garland moved keeps its shape; taken off, it starts over straight', () => {
    let s = place(owning('festone'), 'festone', 0.5, 0.6, onTree)!;
    s = bendChain(s, 'festone', 0, 0.4, 0.5);
    const shape = placedOf(s, 'festone')!.chain!;
    const it = placedOf(s, 'festone')!;
    const moved = place(s, 'festone', it.x, it.y + 0.1, onTree)!;
    placedOf(moved, 'festone')!.chain!.forEach(([x, y], i) => {
      expect(x).toBeCloseTo(shape[i]![0]);
      expect(y).toBeCloseTo(shape[i]![1] + 0.1);
    });
    const again = place(takeOff(s, 'festone'), 'festone', 0.5, 0.6, onTree)!;
    for (const [, y] of placedOf(again, 'festone')!.chain!) expect(y).toBe(0.6);
  });

  it('never off the picture', () => {
    const s = bendChain(place(owning('lucine'), 'lucine', 0.5, 0.6, onTree)!, 'lucine', 0, -3, 9);
    expect(placedOf(s, 'lucine')!.chain![0]).toEqual([0, 1]);
  });

  it('an old save opens with a bare tree still to collect', () => {
    const { tree: _tree, ...old } = newState();
    void _tree;
    const s = migrate(JSON.parse(JSON.stringify(old)));
    expect(s.tree.placed).toEqual([]);
    expect(specialsView(s, dec(3)).tree).toBe('ready');
  });
});

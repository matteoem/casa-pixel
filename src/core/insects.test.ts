import { describe, expect, it } from 'vitest';
import { INSECTS, TINY_INSECTS, ALL_INSECTS } from '../content/insects';
import { FISH_SPECIES } from '../content/fish';
import { newState, type GameState } from './state';
import { migrate } from './saves';
import type { Phase } from './calendar';
import { catchInsect, outIn, INSECT_NET, INSECT_QUIZ, insectEscapes, insectLanded, insectView, insectsOut, INSECTS_OUT, netLeft, respawnInsects, SHORES, useNet } from './insects';
import { LEGEND_PITY } from './draws';

const at = (s: GameState, day: number, phase: Phase): GameState => ({ ...s, calendar: { ...s.calendar, day, phase } });
const half = () => 0.5;

describe('the insects', () => {
  it('40, ids unique and never the same as a fish (records are shared)', () => {
    expect(INSECTS).toHaveLength(40);
    const ids = new Set(INSECTS.map((i) => i.id));
    expect(ids.size).toBe(40);
    for (const f of FISH_SPECIES) expect(ids.has(f.id)).toBe(false);
  });
  it('one legendary per family, sizes that make sense', () => {
    const fams = new Set(INSECTS.map((i) => i.family));
    expect(fams.size).toBe(6);
    for (const f of fams) expect(INSECTS.filter((i) => i.family === f && i.kind === 'leggendario')).toHaveLength(1);
    for (const i of INSECTS) {
      expect(i.size[0]).toBeLessThanOrEqual(i.size[1]);
      expect(i.px).toBeGreaterThanOrEqual(24);
    }
  });
});

describe('who is out on the shores', () => {
  it('a few at a time, all different, each on its own shore, all of this part of the day', () => {
    for (const phase of ['mattina', 'pomeriggio', 'sera'] as Phase[]) {
      for (let day = 1; day <= 30; day++) {
        const out = insectsOut(at(newState(), day, phase));
        expect(out).toHaveLength(INSECTS_OUT);
        expect(new Set(out.map((o) => o.id)).size).toBe(INSECTS_OUT);
        expect(new Set(out.map((o) => o.shore)).size).toBe(INSECTS_OUT);
        for (const o of out) {
          expect(o.shore).toBeGreaterThanOrEqual(0);
          expect(o.shore).toBeLessThan(SHORES);
          const m = INSECTS.find((i) => i.id === o.id)!.moment;
          expect([phase, 'sempre']).toContain(m);
        }
      }
    }
  });
  it('the same all through that part of the day; different ones on other days', () => {
    const s = at(newState(), 4, 'pomeriggio');
    expect(insectsOut(s)).toEqual(insectsOut({ ...s, xp: 99 }));
    const days = Array.from({ length: 12 }, (_, d) => insectsOut(at(newState(), d + 1, 'pomeriggio')).map((o) => o.id).join());
    expect(new Set(days).size).toBeGreaterThan(6);
  });
  it('common ones come out more often than legendary ones', () => {
    const count = { comune: 0, leggendario: 0 };
    for (let day = 1; day <= 300; day++)
      for (const phase of ['mattina', 'pomeriggio', 'sera'] as Phase[])
        for (const o of insectsOut(at(newState(), day, phase))) {
          const k = INSECTS.find((i) => i.id === o.id)!.kind;
          if (k === 'comune' || k === 'leggendario') count[k]++;
        }
    expect(count.leggendario).toBeGreaterThan(0);
    expect(count.comune).toBeGreaterThan(count.leggendario * 4);
  });
});

describe('catching one', () => {
  const s0 = at(newState(), 3, 'mattina');
  const first = insectsOut(s0)[0]!;

  it('counts it, gives a pinch of magic dust, and another one flies in on a free shore', () => {
    const r = catchInsect(s0, first.id, half, '2026-12-03')!;
    expect(r.first).toBe(true);
    expect(r.state.bestiary.insects[first.id]).toBe(1);
    expect(r.state.magic.dust).toBe(1);
    const out = insectsOut(r.state);
    expect(out).toHaveLength(INSECTS_OUT);
    expect(out.map((o) => o.id)).not.toContain(first.id);
    expect(new Set(out.map((o) => o.id)).size).toBe(INSECTS_OUT);
    expect(new Set(out.map((o) => o.shore)).size).toBe(INSECTS_OUT);
    // the two that were there stay where they were
    for (const o of insectsOut(s0).slice(1)) expect(out).toContainEqual(o);
    expect(catchInsect(r.state, first.id, half, '2026-12-03')).toBeNull();
  });
  it('only one that is out now', () => {
    const notOut = INSECTS.find((i) => !insectsOut(s0).some((o) => o.id === i.id))!;
    expect(catchInsect(s0, notOut.id, half, '2026-12-03')).toBeNull();
  });
  it('a size in its range, the record and the first day', () => {
    const r = catchInsect(s0, first.id, () => 0.999, '2026-12-03')!;
    const sp = INSECTS.find((i) => i.id === first.id)!;
    expect(r.size).toBe(sp.size[1]);
    expect(r.record).toBe(true);
    expect(r.state.bestiary.records[first.id]).toBe(sp.size[1]);
    expect(r.state.bestiary.firstDay[first.id]).toBe('2026-12-03');
  });
  it('the second time it is not new, and the first day stays', () => {
    const a = catchInsect(s0, first.id, () => 0, '2026-12-03')!.state;
    // the same one out again later (a dev lot): caught a second time
    const later = { ...a, insectField: { key: a.insectField!.key, out: [{ id: first.id, shore: 0 }] } };
    const r = catchInsect(later, first.id, () => 0.999, '2026-12-04')!;
    expect(r.first).toBe(false);
    expect(r.state.bestiary.insects[first.id]).toBe(2);
    expect(r.state.bestiary.firstDay[first.id]).toBe('2026-12-03');
  });
  it('the next part of the day has its own lot', () => {
    const r = catchInsect(s0, first.id, half, '2026-12-03')!;
    const afternoon = insectsOut(at(r.state, 3, 'pomeriggio'));
    expect(afternoon).toHaveLength(INSECTS_OUT);
    for (const o of afternoon) expect(['pomeriggio', 'sempre']).toContain(INSECTS.find((i) => i.id === o.id)!.moment);
  });
});

describe('when it gets away (the chase lost, or the quizzes)', () => {
  const s0 = at(newState(), 3, 'mattina');
  const [a, b, c] = insectsOut(s0);
  it('it flies to another free shore and stays out: she can go after it again', () => {
    const s = insectEscapes(s0, a!.id, half)!;
    const out = insectsOut(s);
    const moved = out.find((o) => o.id === a!.id)!;
    expect(moved.shore).not.toBe(a!.shore);
    expect([b!.shore, c!.shore]).not.toContain(moved.shore);
    expect(out).toContainEqual(b);
    expect(out).toContainEqual(c);
    expect(s.bestiary.insects[a!.id]).toBeUndefined();
  });
  it('only one that is out now', () => {
    const notOut = INSECTS.find((i) => !insectsOut(s0).some((o) => o.id === i.id))!;
    expect(insectEscapes(s0, notOut.id, half)).toBeNull();
  });
});

describe('the new ones follow the rules of the fish (core/draws.ts)', () => {
  it(`after ${LEGEND_PITY} without a legendary, the one that flies in is a legendary she misses`, () => {
    const s0 = { ...at(newState(), 3, 'mattina'), pity: { fish: 0, insects: LEGEND_PITY, deep: 0, tiny: 0 } };
    const first = insectsOut(s0)[0]!;
    // the lot itself already brings one
    const legends = insectsOut(s0).filter((o) => INSECTS.find((i) => i.id === o.id)!.kind === 'leggendario');
    expect(legends.length).toBeGreaterThan(0);
    const r = catchInsect(s0, first.id, half, '2026-12-03')!;
    expect(r.state.pity.insects).toBeLessThan(LEGEND_PITY);
  });
  it('every one that flies in counts towards the guarantee', () => {
    const s0 = at(newState(), 3, 'mattina');
    const r = catchInsect(s0, insectsOut(s0)[0]!.id, () => 0.01, '2026-12-03')!;
    expect(r.state.pity.insects).toBeGreaterThan(0);
  });
});

describe('the net: strokes a day', () => {
  const day = new Date(2026, 11, 4, 15);
  it(`${INSECT_NET} a real day; each chase uses one; none left: null; the next day they are back`, () => {
    let s: GameState | null = newState();
    expect(netLeft(s, day)).toBe(INSECT_NET);
    for (let i = 0; i < INSECT_NET; i++) s = useNet(s!, day);
    expect(netLeft(s!, day)).toBe(0);
    expect(useNet(s!, day)).toBeNull();
    expect(netLeft(s!, new Date(2026, 11, 5, 9))).toBe(INSECT_NET);
  });
});

describe('the quizzes after the chase', () => {
  it('2/2/3/5 right answers, with 1/1/2/2 mistakes allowed (the hard part is the chase)', () => {
    expect(INSECT_QUIZ).toEqual({ comune: { quizzes: 2, mistakes: 1 }, noncomune: { quizzes: 2, mistakes: 1 }, raro: { quizzes: 3, mistakes: 2 }, leggendario: { quizzes: 5, mistakes: 2 } });
    expect(insectLanded('comune', [true, false])).toBe(true);
    expect(insectLanded('comune', [false, false])).toBe(false);
    expect(insectLanded('leggendario', [true, false, true, false, true])).toBe(true);
    expect(insectLanded('leggendario', [false, false, false, true, true])).toBe(false);
  });
});

describe('the Insetti page', () => {
  it('every insect in order, numbered, with how many times she caught it', () => {
    const s0 = at(newState(), 3, 'mattina');
    const id = insectsOut(s0)[0]!.id;
    const v = insectView(catchInsect(s0, id, half, '2026-12-03')!.state);
    expect(v.map((x) => x.id)).toEqual(INSECTS.map((x) => x.id));
    expect(v[0]!.number).toBe(1);
    expect(v.find((x) => x.id === id)!.caught).toBe(1);
    expect(v.filter((x) => x.caught > 0)).toHaveLength(1);
  });
});

describe('older saves', () => {
  it('open with no insects, no dust and nothing taken', () => {
    const { magic: _m, insectsTaken: _t, ...old } = newState();
    const m = migrate({ ...old, bestiary: { fish: { loafFish: 2 }, records: {}, firstDay: {} } });
    expect(m.bestiary.insects).toEqual({});
    expect(m.bestiary.fish).toEqual({ loafFish: 2 });
    expect(m.magic).toEqual({ dust: 0, portions: 0, gifted: false });
    expect(m.insectsTaken).toBeNull();
  });
});

describe('new insects on the shores (the dev command ?insetti)', () => {
  it('a new lot now: as many as usual, on the shores, not the same ones, and they can be caught', () => {
    const s0 = at(newState(), 3, 'mattina');
    const before = insectsOut(s0).map((o) => o.id);
    const again = respawnInsects(s0);
    const out = insectsOut(again);
    expect(out).toHaveLength(INSECTS_OUT);
    for (const o of out) expect(o.shore).toBeLessThan(SHORES);
    expect(out.map((o) => o.id).sort()).not.toEqual([...before].sort());
    expect(catchInsect(again, out[0]!.id, () => 0.5, '2026-12-03')).not.toBeNull();
  });

  it('each new lot is another one; the next part of the day goes back to its usual lot', () => {
    const s0 = at(newState(), 3, 'mattina');
    const a = respawnInsects(s0);
    const b = respawnInsects(a);
    expect(insectsOut(b).map((o) => o.id)).not.toEqual(insectsOut(a).map((o) => o.id));
    const later = { ...b, calendar: { ...b.calendar, phase: 'pomeriggio' as Phase } };
    expect(insectsOut(later)).toEqual(insectsOut(at(newState(), 3, 'pomeriggio')));
  });
});

describe('the Minuscoli of the Prato Alto (8/12)', () => {
  const s0 = at(newState(), 3, 'mattina');
  it('12: 5 common, 4 uncommon, 2 rare, 1 legendary, their own family, ids never like another creature', () => {
    expect(TINY_INSECTS).toHaveLength(12);
    const n = (k: string) => TINY_INSECTS.filter((i) => i.kind === k).length;
    expect([n('comune'), n('noncomune'), n('raro'), n('leggendario')]).toEqual([5, 4, 2, 1]);
    expect(TINY_INSECTS.every((i) => i.family === 'tiny' && i.unit === 'mm')).toBe(true);
    const ids = new Set([...ALL_INSECTS.map((i) => i.id), ...FISH_SPECIES.map((f) => f.id)]);
    expect(ids.size).toBe(ALL_INSECTS.length + FISH_SPECIES.length);
  });
  it('out in the Prato Alto: only Minuscoli, on its own places; at the lake never a Minuscolo', () => {
    const { out, spots } = outIn('prato');
    for (let day = 1; day <= 40; day++)
      for (const phase of ['mattina', 'pomeriggio', 'sera'] as Phase[]) {
        const s = at(newState(), day, phase);
        const tiny = insectsOut(s, 'prato');
        expect(tiny).toHaveLength(out);
        expect(new Set(tiny.map((o) => o.shore)).size).toBe(out);
        for (const o of tiny) {
          expect(TINY_INSECTS.some((i) => i.id === o.id)).toBe(true);
          expect(o.shore).toBeLessThan(spots);
        }
        for (const o of insectsOut(s)) expect(INSECTS.some((i) => i.id === o.id)).toBe(true);
      }
  });
  it('caught: counted like the others, a pinch of dust, another one on the free place; the lake untouched', () => {
    const lake = insectsOut(s0);
    const [a, b] = insectsOut(s0, 'prato');
    const r = catchInsect(s0, a!.id, half, '2026-12-08')!;
    expect(r.state.bestiary.insects[a!.id]).toBe(1);
    expect(r.state.magic.dust).toBe(1);
    const now = insectsOut(r.state, 'prato');
    expect(now).toHaveLength(2);
    expect(now).toContainEqual(b);
    expect(now.map((o) => o.id)).not.toContain(a!.id);
    expect(now.find((o) => o.id !== b!.id)!.shore).not.toBe(a!.shore);
    expect(insectsOut(r.state)).toEqual(lake);
    // its own count towards a legendary
    expect(r.state.pity.insects).toBe(0);
    expect(r.state.pity.tiny).toBeGreaterThan(0);
  });
  it('got away: to the other free place', () => {
    const [a, b] = insectsOut(s0, 'prato');
    const s = insectEscapes(s0, a!.id, half)!;
    const moved = insectsOut(s, 'prato').find((o) => o.id === a!.id)!;
    expect([a!.shore, b!.shore]).not.toContain(moved.shore);
  });
  it('the Minuscoli page lists the 12; the Insetti page stays the lake’s 40', () => {
    expect(insectView(s0, 'prato').map((x) => x.id)).toEqual(TINY_INSECTS.map((x) => x.id));
    expect(insectView(s0)).toHaveLength(40);
  });
  it('a new lot in the Prato Alto (dev) leaves the lake alone', () => {
    const again = respawnInsects(s0, 'prato');
    expect(insectsOut(again)).toEqual(insectsOut(s0));
    expect(insectsOut(again, 'prato')).toHaveLength(2);
  });
});


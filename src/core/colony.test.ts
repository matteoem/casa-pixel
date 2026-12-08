import { describe, expect, it } from 'vitest';
import { buildStage, COLONY_STAGES, MATERIAL_SPOTS, MATERIALS, MATS_PER_DAY, materialsOut, nextStage, pickMaterial } from './colony';
import { migrate } from './saves';
import { newState, type GameState } from './state';

const day = (d: number, h = 12) => new Date(2026, 11, d, h);
const key = (d: number) => `2026-12-${String(d).padStart(2, '0')}`;
const withColony = (c: Partial<GameState['colony']>, quizzes = 0, d = 8): GameState => ({
  ...newState(),
  quizDays: quizzes ? { [key(d)]: { segnali: [quizzes, 2] } } : {},
  colony: { ...newState().colony, ...c },
});
const needOf = (stage: number) => COLONY_STAGES[stage]!.mats;

describe('the colony of the Prato Alto, rebuilt in five stages', () => {
  it('five stages, each asking materials of the six kinds and more quizzes than the one before', () => {
    expect(COLONY_STAGES).toHaveLength(5);
    for (let i = 0; i < COLONY_STAGES.length; i++) {
      const st = COLONY_STAGES[i]!;
      expect(Object.keys(st.mats).every((m) => (MATERIALS as readonly string[]).includes(m))).toBe(true);
      if (i) expect(st.quizzes).toBeGreaterThan(COLONY_STAGES[i - 1]!.quizzes);
    }
    // every kind is asked somewhere
    for (const m of MATERIALS) expect(COLONY_STAGES.some((st) => (st.mats[m] ?? 0) > 0)).toBe(true);
  });

  it('the next stage: what it asks, what she has, what is missing', () => {
    const n = nextStage(withColony({}), day(8))!;
    expect(n.stage).toBe(1);
    expect(n.missingQuizzes).toBe(COLONY_STAGES[0]!.quizzes);
    expect(n.missing).toEqual(needOf(0));
    expect(n.ready).toBe(false);
  });

  it('built with the materials and the quizzes of today: the materials spent, the day marked', () => {
    const s = withColony({ mats: { ...needOf(0), petal: 1 } }, COLONY_STAGES[0]!.quizzes);
    expect(nextStage(s, day(8))!.ready).toBe(true);
    const b = buildStage(s, day(8))!;
    expect(b.colony.stage).toBe(1);
    expect(b.colony.lastDay).toBe(key(8));
    expect(b.colony.mats).toEqual({ petal: 1 });
  });

  it('at most one stage a real day; yesterday’s quizzes do not count', () => {
    const s = withColony({ mats: { seed: 99, dew: 99, petal: 99, crumb: 99, twig: 99, resin: 99 } }, 500);
    const b = buildStage(s, day(8))!;
    expect(nextStage(b, day(8))).toMatchObject({ doneToday: true, ready: false });
    expect(buildStage(b, day(8))).toBeNull();
    // the next day: no quizzes yet
    expect(nextStage(b, day(9))).toMatchObject({ doneToday: false, ready: false, quizzesToday: 0 });
  });

  it('missing a material: not built', () => {
    const need = needOf(0);
    const first = Object.keys(need)[0]!;
    const s = withColony({ mats: { ...need, [first]: need[first as keyof typeof need]! - 1 } }, 500);
    expect(nextStage(s, day(8))!.missing).toEqual({ [first]: 1 });
    expect(buildStage(s, day(8))).toBeNull();
  });

  it('all five: nothing next', () => {
    expect(nextStage(withColony({ stage: 5 }), day(8))).toBeNull();
    expect(buildStage(withColony({ stage: 5 }), day(8))).toBeNull();
  });
});

describe('the materials of the day, in the fixed places of the Prato Alto', () => {
  it(`${MATS_PER_DAY} a real day, on different places, of the kinds the next stage asks`, () => {
    for (let d = 1; d <= 30; d++) {
      for (const stage of [0, 2, 4]) {
        const out = materialsOut(withColony({ stage }), day(d));
        expect(out).toHaveLength(MATS_PER_DAY);
        expect(new Set(out.map((m) => m.spot)).size).toBe(MATS_PER_DAY);
        for (const m of out) {
          expect(m.spot).toBeGreaterThanOrEqual(0);
          expect(m.spot).toBeLessThan(MATERIAL_SPOTS);
          expect(needOf(stage)[m.mat]).toBeGreaterThan(0);
        }
      }
    }
  });

  it('the same all day long, other places another day', () => {
    const s = withColony({});
    expect(materialsOut(s, day(8, 9))).toEqual(materialsOut(s, day(8, 22)));
    const days = new Set(Array.from({ length: 10 }, (_, d) => JSON.stringify(materialsOut(s, day(d + 1)))));
    expect(days.size).toBeGreaterThan(5);
  });

  it('picked with A: one more of that kind, gone from its place until tomorrow', () => {
    const s = withColony({});
    const [m] = materialsOut(s, day(8));
    const p = pickMaterial(s, m!.spot, day(8))!;
    expect(p.colony.mats[m!.mat]).toBe(1);
    expect(materialsOut(p, day(8)).map((x) => x.spot)).not.toContain(m!.spot);
    expect(pickMaterial(p, m!.spot, day(8))).toBeNull();
    expect(materialsOut(p, day(9))).toHaveLength(MATS_PER_DAY);
  });

  it('a place with nothing today: null', () => {
    const s = withColony({});
    const empty = Array.from({ length: MATERIAL_SPOTS }, (_, k) => k).find((k) => !materialsOut(s, day(8)).some((m) => m.spot === k))!;
    expect(pickMaterial(s, empty, day(8))).toBeNull();
  });

  it('a day of materials is about what a stage asks: the five take one to two weeks', () => {
    // she picks everything every day and builds as soon as she can (quizzes always done)
    let s = withColony({});
    let days = 0;
    for (let d = 1; d <= 31 && s.colony.stage < 5; d++) {
      days = d;
      for (const m of materialsOut(s, day(d))) s = pickMaterial(s, m.spot, day(d))!;
      const q = { ...s, quizDays: { [key(d)]: { segnali: [100, 0] as [number, number] } } };
      s = buildStage(q, day(d)) ?? s;
    }
    expect(s.colony.stage).toBe(5);
    expect(days).toBeGreaterThanOrEqual(7);
    expect(days).toBeLessThanOrEqual(14);
  });

  it('the colony rebuilt: no more materials', () => {
    expect(materialsOut(withColony({ stage: 5 }), day(8))).toEqual([]);
  });
});

describe('older saves', () => {
  it('open with the colony in ruins and nothing in the bag', () => {
    const { colony: _c, tinyField: _t, ...old } = newState();
    const m = migrate({ ...old, pity: { fish: 3, insects: 2, deep: 1 } });
    expect(m.colony).toEqual({ stage: 0, lastDay: null, mats: {}, picked: null });
    expect(m.tinyField).toBeNull();
    expect(m.pity).toEqual({ fish: 3, insects: 2, deep: 1, tiny: 0 });
  });
});

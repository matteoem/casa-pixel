import { describe, expect, it } from 'vitest';
import { barter, BARTER_DUST, BARTER_MATS, buildStage, COLONY_ROOMS, COLONY_STAGES, elderRoom, MATERIAL_SPOTS, MATERIALS, MATS_PER_DAY, materialsOut, meadowToday, nextStage, pickMaterial, roomOpen } from './colony';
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

  it('the colony rebuilt: still 5 a day (crafting, the shop of the queen), every kind over a few days', () => {
    const s = withColony({ stage: 5 });
    expect(materialsOut(s, day(8))).toHaveLength(MATS_PER_DAY);
    const kinds = new Set([8, 9, 10].flatMap((d) => materialsOut(s, day(d)).map((m) => m.mat)));
    expect([...kinds].sort()).toEqual([...MATERIALS].sort());
  });
});

describe('the storeroom barter (from stage 2, decided 10/12)', () => {
  const built = (mats: GameState['colony']['mats'], dust = 0, stage = 2): GameState => ({ ...withColony({ stage, mats }), magic: { dust, portions: 0, gifted: true } });

  it(`${BARTER_MATS} materials of any kind for 1 of her choice`, () => {
    expect(BARTER_MATS).toBe(3);
    const s = barter(built({ seed: 2, twig: 2 }), { seed: 2, twig: 1 }, 'resin')!;
    expect(s.colony.mats).toEqual({ twig: 1, resin: 1 });
  });

  it(`or ${BARTER_DUST} pinches of magic dust for 1: dear on purpose, it saves days`, () => {
    expect(BARTER_DUST).toBe(5);
    const s = barter(built({ dew: 1 }, 12), 'dust', 'dew')!;
    expect(s.colony.mats).toEqual({ dew: 2 });
    expect(s.magic.dust).toBe(7);
  });

  it('refused: not enough to give, the wrong count, nothing built yet', () => {
    expect(barter(built({ seed: 2 }), { seed: 3 }, 'resin')).toBeNull();
    expect(barter(built({ seed: 4 }), { seed: 4 }, 'resin')).toBeNull();
    expect(barter(built({ seed: 2 }), { seed: 2 }, 'resin')).toBeNull();
    expect(barter(built({}, 4), 'dust', 'resin')).toBeNull();
    expect(barter(built({ seed: 3 }, 9, 1), { seed: 3 }, 'resin')).toBeNull();
    expect(barter(built({ seed: 3 }, 9, 1), 'dust', 'resin')).toBeNull();
  });
});

describe('inside the colony: a room per stage (decided 10/12)', () => {
  it('the door opens the entrance and the ruined hall behind it, then storeroom, mushroom garden, nursery; the queen opens her guest room', () => {
    // the hall joins every room (nursery behind it, storeroom on its left): open from the door on,
    // a ruin until the queen comes back with stage 5 (11/12, the plan of 9/12 left the nursery unreachable)
    const open = (stage: number) => COLONY_ROOMS.filter((r) => roomOpen(withColony({ stage }), r.id)).map((r) => r.id);
    expect(open(0)).toEqual([]);
    expect(open(1)).toEqual(['coloniaIngresso', 'coloniaRegina']);
    expect(open(2)).toEqual(['coloniaIngresso', 'coloniaRegina', 'coloniaMagazzino']);
    expect(open(3)).toEqual(['coloniaIngresso', 'coloniaRegina', 'coloniaMagazzino', 'coloniaFunghi']);
    expect(open(4)).toEqual(['coloniaIngresso', 'coloniaRegina', 'coloniaMagazzino', 'coloniaFunghi', 'coloniaNursery']);
    expect(open(5)).toEqual(COLONY_ROOMS.map((r) => r.id));
  });

  it('the Decana waits outside by the ruin, then keeps the storeroom', () => {
    expect(elderRoom(withColony({ stage: 1 }))).toBe('prato');
    expect(elderRoom(withColony({ stage: 2 }))).toBe('coloniaMagazzino');
  });
});

describe('older saves', () => {
  it('open with the colony in ruins and nothing in the bag', () => {
    const { colony: _c, tinyField: _t, ...old } = newState();
    const m = migrate({ ...old, pity: { fish: 3, insects: 2, deep: 1 } });
    expect(m.colony).toEqual(newState().colony);
    expect(m.tinyField).toBeNull();
    expect(m.pity).toEqual({ fish: 3, insects: 2, deep: 1, tiny: 0 });
  });

  it('a colony saved before 10/12 keeps its stage and materials and gets the new fields empty', () => {
    const m = migrate({ ...newState(), colony: { stage: 2, lastDay: '2026-12-09', mats: { seed: 1 }, picked: null } });
    expect(m.colony).toEqual({ ...newState().colony, stage: 2, lastDay: '2026-12-09', mats: { seed: 1 } });
  });
});

describe('what the Prato Alto gives, said by the Decana (11/12)', () => {
  it('the kinds of today (even once picked) and of tomorrow, from the same draw', () => {
    const s = withColony({ stage: 1 });
    const kinds = (d: number) => [...new Set(materialsOut(withColony({ stage: 1 }), day(d)).map((m) => m.mat))];
    const t = meadowToday(s, day(8));
    expect(t.today).toEqual(MATERIALS.filter((m) => kinds(8).includes(m)));
    expect(t.tomorrow).toEqual(MATERIALS.filter((m) => kinds(9).includes(m)));
    let picked = s;
    for (const m of materialsOut(s, day(8))) picked = pickMaterial(picked, m.spot, day(8))!;
    expect(meadowToday(picked, day(8)).today).toEqual(t.today);
  });
  it('over two days every kind the stage asks shows up', () => {
    for (const stage of [0, 1, 2, 3, 4])
      for (let d = 1; d <= 20; d++) {
        const t = meadowToday(withColony({ stage }), day(d));
        const both = new Set([...t.today, ...t.tomorrow]);
        for (const m of Object.keys(COLONY_STAGES[stage]!.mats)) expect(both.has(m as never), `stage ${stage} day ${d}: ${m}`).toBe(true);
      }
  });
});

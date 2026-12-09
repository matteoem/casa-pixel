import { describe, expect, it } from 'vitest';
import { DEEP_SPECIES, FISH_SPECIES } from '../content/fish';
import { bestiaryView, drawCatch, drawSize, recordCatch } from './bestiary';
import { cast, castsLeft, CASTS_PER_DAY, type FishKind } from './books';
import { afterFight, castsLine, DEEP_CASTS_PER_DAY, deepCast, deepCastsLeft, deepOpen, extraHeart } from './deep';
import { LEGEND_PITY } from './draws';
import { migrate } from './saves';
import { newState, type GameState } from './state';

const day = new Date(2026, 11, 8, 15);
const nextDay = new Date(2026, 11, 9, 9);

describe('the deep casts', () => {
  it('6 a real day, counted apart from the 20 of the lake', () => {
    let s = newState();
    expect(deepCastsLeft(s, day)).toBe(DEEP_CASTS_PER_DAY);
    for (let i = 0; i < DEEP_CASTS_PER_DAY; i++) s = deepCast(s, day)!;
    expect(deepCastsLeft(s, day)).toBe(0);
    expect(deepCast(s, day)).toBeNull();
    // the lake's casts are untouched
    expect(castsLeft(s, day)).toBe(CASTS_PER_DAY);
    // and the lake's casts do not touch the deep ones
    expect(deepCastsLeft(cast(newState(), day)!, day)).toBe(DEEP_CASTS_PER_DAY);
  });

  it('a new real day gives them back', () => {
    let s = newState();
    for (let i = 0; i < 3; i++) s = deepCast(s, day)!;
    expect(deepCastsLeft(s, day)).toBe(3);
    expect(deepCastsLeft(s, nextDay)).toBe(DEEP_CASTS_PER_DAY);
  });

  it('the line on screen: the lake, and the deep once the trawler is ready', () => {
    const s = newState();
    expect(castsLine(s, day)).toBe('Lanci 20');
    const open: GameState = { ...s, boat: { ...s.boat, stage: 3 } };
    expect(deepOpen(open)).toBe(true);
    expect(castsLine(deepCast(cast(open, day)!, day)!, day)).toBe('Lanci 19 · Abissi 5');
  });

  it('an old save opens with the deep casts and their legendary count at zero', () => {
    const old = JSON.parse(JSON.stringify(newState()));
    delete old.deep;
    delete old.pity.deep;
    const m = migrate(old);
    expect(m.deep).toEqual({ casts: null, snaps: 0 });
    expect(m.pity.deep).toBe(0);
  });
});

describe('the extra heart after two fish escaped (9/12)', () => {
  it('counts the fish escaped in a row: a landed fish starts again from zero, letting go changes nothing', () => {
    let s = newState();
    expect(extraHeart(s)).toBe(false);
    s = afterFight(s, 'escaped');
    expect(extraHeart(s)).toBe(false);
    s = afterFight(afterFight(s, null), 'escaped');
    expect(s.deep.snaps).toBe(2);
    expect(extraHeart(s)).toBe(true);
    s = afterFight(s, 'landed');
    expect(s.deep.snaps).toBe(0);
    expect(extraHeart(s)).toBe(false);
  });
  it('an older save opens with no fish escaped', () => {
    const old = JSON.parse(JSON.stringify(newState()));
    delete old.deep.snaps;
    expect(migrate(old).deep.snaps).toBe(0);
  });
});

describe('the fish of the Deep Waters', () => {
  it('20, with the ids and rarities decided on 8/12, none of them a lake fish', () => {
    const count = (k: FishKind) => DEEP_SPECIES.filter((s) => s.kind === k).length;
    expect([count('comune'), count('noncomune'), count('raro'), count('leggendario')]).toEqual([8, 6, 4, 2]);
    expect(DEEP_SPECIES.map((s) => s.id)).toEqual([
      'soupLantern', 'gummyJelly', 'breadstickEel', 'oliveFish', 'teabagRay', 'shellPasta', 'riceCrab', 'meringueSquid',
      'cheesePuffer', 'pretzelSeahorse', 'porciniJelly', 'saffronOctopus', 'mixerEel', 'quicheCrab',
      'chandelierAngler', 'teapotNautilus', 'weddingCakeTurtle', 'sprinkleWhaleShark', 'ovenDragonfish', 'lanternQueen',
    ]);
    const lake = new Set(FISH_SPECIES.map((s) => s.id));
    for (const f of DEEP_SPECIES) expect(lake.has(f.id), f.id).toBe(false);
  });

  it('in the deep only deep fish bite, at the lake only lake fish', () => {
    const deep = new Set(DEEP_SPECIES.map((s) => s.id));
    let s = newState();
    for (let i = 0; i < 300; i++) {
      const d = drawCatch(s, Math.random, 'abissi');
      expect(deep.has(d.species), d.species).toBe(true);
      s = d.state;
      expect(deep.has(drawCatch(newState(), Math.random).species)).toBe(false);
    }
  });

  it('the deep legendary is guaranteed on its own count: the lake count does not move', () => {
    const s: GameState = { ...newState(), pity: { fish: 7, insects: 0, deep: LEGEND_PITY, tiny: 0 } };
    const d = drawCatch(s, () => 0.5, 'abissi');
    expect(d.kind).toBe('leggendario');
    expect(d.state.pity).toEqual({ fish: 7, insects: 0, deep: 0, tiny: 0 });
    const lake = drawCatch(s, () => 0.1);
    expect(lake.state.pity.deep).toBe(LEGEND_PITY);
  });

  it('a deep fish goes in the Bestiario under its own section, and never completes the lake aquarium', () => {
    const all = Object.fromEntries(FISH_SPECIES.slice(1).map((f) => [f.id, 1]));
    const s: GameState = { ...newState(), bestiary: { fish: all, records: {}, firstDay: {}, insects: {} } };
    const r = recordCatch(s, 'lanternQueen', { size: drawSize('lanternQueen', () => 0), day: '2026-12-08' });
    expect(r.first).toBe(true);
    expect(r.complete).toBe(false);
    expect(r.state.bestiary.records.lanternQueen).toBe(300);
    const deep = bestiaryView(r.state, 'abissi');
    expect(deep.map((f) => f.id)).toEqual(DEEP_SPECIES.map((f) => f.id));
    expect(deep.find((f) => f.id === 'lanternQueen')!.caught).toBe(1);
    expect(deep[0]!.number).toBe(1);
    expect(bestiaryView(r.state).map((f) => f.id)).toEqual(FISH_SPECIES.map((f) => f.id));
  });
});

import { describe, expect, it } from 'vitest';
import { ROOMS } from '../world/rooms';
import { homeOf } from './home';
import { newState, type GameState } from './state';
import { checkTrophies, TROPHIES } from './trophies';

const now = new Date(2026, 11, 3, 18);
const recipes = ['a', 'b'];
const check = (s: GameState) => checkTrophies(s, now, recipes);

describe('trophies', () => {
  it('nothing done, nothing won', () => {
    expect(check(newState()).newly).toEqual([]);
  });
  it('the first scheda, a perfect one, a passed exam', () => {
    const s = { ...newState(), schede: [{ day: '2026-12-03', errors: 0, at: '' }], exams: [{ day: '2026-12-03', errors: 3, at: '' }] };
    expect(check(s).newly).toEqual(['prima-scheda', 'scheda-perfetta', 'esame-superato']);
  });
  it('quizzes: 100 and 500 in total; 7 and 30 days in a row', () => {
    expect(check({ ...newState(), quizTotal: 120 }).newly).toEqual(['cento-quiz']);
    const week = Array.from({ length: 7 }, (_, i) => `2026-11-${String(27 + i).padStart(2, '0')}`).map((d) => d.replace('2026-11-31', '2026-12-01').replace('2026-11-32', '2026-12-02').replace('2026-11-33', '2026-12-03'));
    expect(check({ ...newState(), streakDays: week }).newly).toEqual(['sette-giorni']);
  });
  it('cooking: a dish with 3 stars, 10 dishes, every recipe with 3 stars', () => {
    const s = { ...newState(), cookBook: { a: { best: 3, times: 6 }, b: { best: 3, times: 4 } } };
    expect(check(s).newly).toEqual(['tre-stelle', 'dieci-piatti', 'tutte-ricette']);
  });
  it('a trophy is won once', () => {
    const s = check({ ...newState(), quizTotal: 120 }).state;
    expect(check(s).newly).toEqual([]);
    expect(s.trophies).toEqual(['cento-quiz']);
  });
  it('the first trophy opens the portal in the corridor, against the wall under the painting', () => {
    const s = check({ ...newState(), quizTotal: 120 }).state;
    const portal = homeOf(s.home, ROOMS).placed.filter((p) => p.sprite === 'gen:portal0');
    expect(portal).toHaveLength(1);
    expect(portal[0]).toMatchObject({ room: 'corridoio', x: 7, y: 3 });
    const again = check({ ...s, quizTotal: 600 }).state;
    expect(homeOf(again.home, ROOMS).placed.filter((p) => p.sprite === 'gen:portal0')).toHaveLength(1);
  });
  it('ten trophies, each with its own drawing', () => {
    expect(TROPHIES).toHaveLength(10);
    expect(new Set(TROPHIES.map((t) => t.sprite)).size).toBe(10);
  });
});

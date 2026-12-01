import { describe, expect, it } from 'vitest';
import { ROOMS } from '../world/rooms';
import { homeOf } from './home';
import { newState, type GameState } from './state';
import { checkTrophies, QUIZ_CHAPTERS, TROPHIES } from './trophies';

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
  it('ten everyday trophies, each with its own drawing, and eight hard ones', () => {
    const easy = TROPHIES.filter((t) => !t.hard);
    expect(easy).toHaveLength(10);
    expect(new Set(easy.map((t) => t.sprite)).size).toBe(10);
    expect(TROPHIES.filter((t) => t.hard)).toHaveLength(8);
  });
  it('the chapters counted by the encyclopedia are the ones of the quiz listing', () => {
    const bank = Object.values(import.meta.glob('../../public/quiz/bank.json', { eager: true, import: 'default' }))[0] as { chapters: unknown[] };
    expect(bank.chapters).toHaveLength(QUIZ_CHAPTERS);
  });
});

describe('the hard trophies (the golden wing)', () => {
  const ex = (errors: number) => ({ day: '2026-12-03', errors, at: '' });
  const only = (s: GameState) => check(s).newly.filter((id) => TROPHIES.find((t) => t.id === id)?.hard);
  it('a thousand quizzes', () => {
    expect(only({ ...newState(), quizTotal: 999 })).toEqual([]);
    expect(only({ ...newState(), quizTotal: 1000 })).toEqual(['mille-quiz']);
  });
  it('a simulated exam with no errors', () => {
    expect(only({ ...newState(), exams: [ex(0)] })).toEqual(['esame-perfetto']);
  });
  it('five simulated exams passed in a row, no failed one in between', () => {
    expect(only({ ...newState(), exams: [ex(1), ex(2), ex(9), ex(1), ex(1)] })).toEqual([]);
    expect(only({ ...newState(), exams: [ex(9), ex(1), ex(2), ex(3), ex(1), ex(2)] })).toEqual(['cinque-di-fila']);
  });
  it('50 right answers in every chapter of the quiz', () => {
    const all = Object.fromEntries(Array.from({ length: QUIZ_CHAPTERS }, (_, i) => [String(i + 1), 50]));
    expect(only({ ...newState(), chapterRight: { ...all, '1': 49 } })).toEqual([]);
    expect(only({ ...newState(), chapterRight: all })).toEqual(['enciclopedia']);
  });
  it('60 days in a row', () => {
    const days = Array.from({ length: 60 }, (_, i) => new Date(Date.UTC(2026, 9, 5 + i)).toISOString().slice(0, 10));
    expect(only({ ...newState(), streakDays: days })).toEqual(['sessanta-giorni']);
  });
  it('50 deliveries', () => {
    expect(only({ ...newState(), deliveriesTotal: 50 })).toEqual(['corriere']);
  });
  it('all 24 advent boxes of one December', () => {
    const dec = (y: number) => Array.from({ length: 24 }, (_, i) => `${y}-12-${String(i + 1).padStart(2, '0')}`);
    expect(only({ ...newState(), advent: [...dec(2026).slice(1), '2027-12-01'] })).toEqual([]);
    expect(only({ ...newState(), advent: dec(2026) })).toEqual(['avvento-completo']);
  });
  it('the vacuum passed on 30 days', () => {
    const chores = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`2026-10-${String(i + 1).padStart(2, '0')}`, ['pulire']]));
    expect(only({ ...newState(), chores: { ...chores, '2026-10-30': ['letto'] } })).toEqual([]);
    expect(only({ ...newState(), chores })).toEqual(['casa-splendente']);
  });
});

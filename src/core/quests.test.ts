import { describe, expect, it } from 'vitest';
import { applyScheda, newState, QUIZ_GOAL, type GameState } from './state';
import { creditQuest, GAME_QUESTS, questsForDay, questStatus, quizProgress, recordCatchForQuests, type QuestOpen } from './quests';
import type { Phase } from './calendar';

const CLOSED: QuestOpen = { lake: false, delivery: false, cartelli: false };
const OPEN: QuestOpen = { lake: true, delivery: true, cartelli: true };
const days = (n: number) => Array.from({ length: n }, (_, i) => new Date(Date.UTC(2026, 11, 1 + i)).toISOString().slice(0, 10));
const ids = (d: string, weekend = false, open = OPEN) => questsForDay(d, weekend, open).map((q) => q.id);
const at = (s: GameState, phase: Phase): GameState => ({ ...s, calendar: { ...s.calendar, phase } });
/** a game day of the 2000 game calendar (chores are kept by game day) */
const gameDay = new Date(2000, 0, 3, 10);
/** a state whose quests for `gameDay` are known: we read them, then act */
const todays = (s: GameState) => questStatus(at(s, 'pomeriggio'), gameDay).map((q) => q);

describe('the quests of a day', () => {
  it('every day the scheda, the quizzes and the cleaning; on weekdays one more in the morning and one in the afternoon', () => {
    const q = questsForDay('2026-12-01', false, CLOSED);
    expect(q.slice(0, 3).map((x) => x.id)).toEqual(['scheda', 'quiz', 'pulire']);
    expect(q.filter((x) => x.phase === 'mattina')).toHaveLength(1);
    expect(q.filter((x) => x.phase === 'pomeriggio')).toHaveLength(1);
    expect(q).toHaveLength(5);
    // the same all day long
    expect(questsForDay('2026-12-01', false, CLOSED)).toEqual(q);
  });
  it('at the weekend two in the morning and two in the afternoon', () => {
    const q = questsForDay('2026-12-05', true, CLOSED);
    expect(q.filter((x) => x.phase === 'mattina')).toHaveLength(2);
    expect(q.filter((x) => x.phase === 'pomeriggio')).toHaveLength(2);
  });
  it('the scheda, the quizzes and the cleaning are for the whole day', () => {
    const q = questsForDay('2026-12-01', false, CLOSED);
    expect(q.filter((x) => ['scheda', 'quiz', 'pulire'].includes(x.id)).every((x) => x.phase === undefined)).toBe(true);
  });
  it('days change (variety)', () => {
    expect(new Set(days(10).map((d) => ids(d, false, CLOSED).join())).size).toBeGreaterThan(3);
  });
  it('at most one game quest a day', () => {
    const game = new Set(GAME_QUESTS.map((g) => g.id));
    for (const d of days(60)) expect(ids(d, true).filter((id) => game.has(id)).length).toBeLessThanOrEqual(1);
    // and they do come up
    expect(days(60).some((d) => ids(d, true).some((id) => game.has(id)))).toBe(true);
  });
  it('a game quest only once that part of the game is open (cooking is always open)', () => {
    const all = days(90).flatMap((d) => [...ids(d, false, CLOSED), ...ids(d, true, CLOSED)]);
    expect(all).not.toContain('pesca');
    expect(all).not.toContain('spesa');
    expect(all).not.toContain('cartelli');
    expect(days(90).flatMap((d) => ids(d, true)).filter((id) => ['pesca', 'spesa', 'cartelli'].includes(id)).length).toBeGreaterThan(0);
  });
});

describe('doing a quest', () => {
  it('an afternoon quest waits for the afternoon; a morning one can still be done after lunch', () => {
    const q = todays(newState());
    const afternoon = q.find((x) => x.phase === 'pomeriggio')!;
    const morning = q.find((x) => x.phase === 'mattina')!;
    expect(creditQuest(at(newState(), 'mattina'), afternoon.id, gameDay)).toBeNull();
    expect(creditQuest(at(newState(), 'pomeriggio'), afternoon.id, gameDay)?.chores['2000-01-03']).toContain(afternoon.id);
    expect(creditQuest(at(newState(), 'pomeriggio'), morning.id, gameDay)?.chores['2000-01-03']).toContain(morning.id);
    expect(creditQuest(at(newState(), 'sera'), afternoon.id, gameDay)).not.toBeNull();
  });
  it('only today\'s quests, once, with their reward', () => {
    const q = todays(newState());
    const one = q.find((x) => x.phase === 'mattina')!;
    const s = creditQuest(at(newState(), 'mattina'), one.id, gameDay)!;
    expect(s.xp).toBeGreaterThan(0);
    expect(creditQuest(s, one.id, gameDay)).toBeNull();
    expect(creditQuest(at(newState(), 'pomeriggio'), 'nonEsiste', gameDay)).toBeNull();
  });
  it('in the morning the list shows the morning and the whole-day quests; after lunch all of them', () => {
    const morning = questStatus(at(newState(), 'mattina'), gameDay);
    expect(morning.some((x) => x.phase === 'pomeriggio')).toBe(false);
    expect(morning.map((x) => x.id)).toContain('scheda');
    expect(questStatus(at(newState(), 'pomeriggio'), gameDay).some((x) => x.phase === 'pomeriggio')).toBe(true);
  });
  it('the quizzes count on the real day, like the scheda (a game day can last several real days)', () => {
    const real = new Date(2026, 11, 2, 19);
    // her save: game day 2 began two real days ago, 57 quizzes on it, none today
    const s: GameState = { ...newState(), calendar: { ...newState().calendar, day: 2 }, quizCount: { day: 2, count: 57 }, quizDays: { '2026-12-01': { '1': [57, 0] } } };
    expect(questStatus(s, gameDay, real).find((q) => q.id === 'quiz')?.done).toBe(false);
    const today: GameState = { ...s, quizDays: { '2026-12-02': { '1': [QUIZ_GOAL, 0] } } };
    expect(questStatus(today, gameDay, real).find((q) => q.id === 'quiz')?.done).toBe(true);
  });
  it('the scheda is done once one is registered today (real day)', () => {
    const real = new Date(2026, 11, 1, 19);
    const s = applyScheda(newState(), 4, real).state;
    expect(questStatus(s, gameDay, real).find((q) => q.id === 'scheda')?.done).toBe(true);
    expect(questStatus(s, gameDay, new Date(2026, 11, 2, 19)).find((q) => q.id === 'scheda')?.done).toBe(false);
  });
});

describe('fishing three fish', () => {
  // a game day with "pesca" among its quests (the lake open)
  const withLake = (s: GameState): GameState => ({ ...s, home: { placed: [{ uid: 'p', sprite: 'gen:portalLake', room: 'cortile', x: 7, y: 3 }], backpack: [], asleep: [] } as unknown as GameState['home'] });
  const findDay = () => {
    for (let d = 3; d < 200; d++) {
      const g = new Date(2000, 0, d, 16);
      if (questStatus(at(withLake(newState()), 'pomeriggio'), g).some((q) => q.id === 'pesca')) return g;
    }
    throw new Error('no fishing day');
  };
  it('three fish caught after lunch complete it', () => {
    const g = findDay();
    let s = at(withLake(newState()), 'pomeriggio');
    s = recordCatchForQuests(recordCatchForQuests(s, g), g);
    expect(questStatus(s, g).find((q) => q.id === 'pesca')?.done).toBe(false);
    s = recordCatchForQuests(s, g);
    expect(questStatus(s, g).find((q) => q.id === 'pesca')?.done).toBe(true);
  });
  it('fish caught in the morning do not count for it (it is an afternoon quest)', () => {
    const g = findDay();
    let s = at(withLake(newState()), 'mattina');
    for (let i = 0; i < 3; i++) s = recordCatchForQuests(s, g);
    expect(questStatus(at(s, 'pomeriggio'), g).find((q) => q.id === 'pesca')?.done).toBe(false);
  });
});

describe('the quizzes of the day, as she reads them', () => {
  // she read "10" next to the scheda and thought she had done 10 schede: the count is the real one
  // (a scheda in the game is 30 quizzes), the goal is said as a goal
  it('says how many she did, not capped at the goal', () => {
    expect(quizProgress(30)).toBe('Quiz di oggi: 30 (obiettivo 30)');
  });
  it('the same before the goal', () => {
    expect(quizProgress(0)).toBe('Quiz di oggi: 0 (obiettivo 30)');
    expect(quizProgress(7)).toBe('Quiz di oggi: 7 (obiettivo 30)');
  });
});

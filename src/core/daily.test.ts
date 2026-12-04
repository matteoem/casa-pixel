import { describe, expect, it } from 'vitest';
import { missedDays, neglectOf, spoil, todayGoal } from './daily';
import { applyScheda, newState, QUIZ_GOAL, type GameState } from './state';
import { recordAnswers } from './stats';

const at = (day: string, hour = 18) => new Date(`${day}T${String(hour).padStart(2, '0')}:00:00`);
const quizzes = (s: GameState, day: string, n = QUIZ_GOAL) => recordAnswers(s, { '1': { answered: n, wrong: 0 } }, at(day));
const scheda = (s: GameState, day: string) => applyScheda(s, 2, at(day)).state;
const fullDay = (s: GameState, day: string) => scheda(quizzes(s, day), day);

describe('the day goal: the quizzes and a scheda, both on the same real day', () => {
  it('counts the quizzes and sees the scheda', () => {
    let s = quizzes(newState(), '2026-12-03', 6);
    expect(todayGoal(s, at('2026-12-03'))).toEqual({ quizzes: 6, scheda: false, done: false });
    s = scheda(quizzes(s, '2026-12-03', QUIZ_GOAL - 6), '2026-12-03');
    expect(todayGoal(s, at('2026-12-03'))).toEqual({ quizzes: QUIZ_GOAL, scheda: true, done: true });
  });
  it('the streak now counts only full days (quizzes alone are not enough any more)', () => {
    const s = quizzes(newState(), '2026-12-03');
    expect(s.streakDays).toEqual([]);
    // the scheda after the quizzes completes the day…
    expect(scheda(s, '2026-12-03').streakDays).toEqual(['2026-12-03']);
    // …and so do the quizzes after the scheda
    expect(quizzes(scheda(newState(), '2026-12-04'), '2026-12-04').streakDays).toEqual(['2026-12-04']);
  });
  it('the days already counted with the old rule stay counted', () => {
    const s = { ...newState(), streakDays: ['2026-12-01'] };
    expect(missedDays(s, at('2026-12-02'))).toBe(0);
  });
});

describe('days missed: how long since the last full day', () => {
  it('nothing yet: a new game misses nothing', () => {
    expect(missedDays(newState(), at('2026-12-03'))).toBe(0);
  });
  it('counts the real days after the last full one, today excluded', () => {
    const s = fullDay(newState(), '2026-12-01');
    expect(missedDays(s, at('2026-12-02'))).toBe(0);
    expect(missedDays(s, at('2026-12-03'))).toBe(1);
    expect(missedDays(s, at('2026-12-06'))).toBe(4);
  });
  it('never a full day: counted from the first day she played', () => {
    const s = quizzes(newState(), '2026-12-01', 3);
    expect(missedDays(s, at('2026-12-01'))).toBe(0);
    expect(missedDays(s, at('2026-12-03'))).toBe(2);
  });
  it('the game day starts at 4: at 1 at night it is still yesterday', () => {
    const s = fullDay(newState(), '2026-12-01');
    expect(missedDays(s, new Date('2026-12-03T01:00:00'))).toBe(0);
  });
});

describe('neglect: 0 to 3, and today done makes it all fine again', () => {
  it('grows with the days missed, at most 3', () => {
    const s = fullDay(newState(), '2026-12-01');
    expect(neglectOf(s, at('2026-12-03'))).toBe(1);
    expect(neglectOf(s, at('2026-12-04'))).toBe(2);
    expect(neglectOf(s, at('2026-12-10'))).toBe(3);
  });
  it('the full day today brings it back to 0 at once', () => {
    const s = fullDay(fullDay(newState(), '2026-12-01'), '2026-12-05');
    expect(neglectOf(s, at('2026-12-05'))).toBe(0);
  });
});

describe('the fridge goes off when she stays away', () => {
  const spoilsAt = { steak: 2, mozzarella: 2, carrot: 3, egg: 3 };
  const withFridge = (s: GameState): GameState => ({ ...s, pantry: { steak: 1, mozzarella: 2, carrot: 1, egg: 3, rice: 2 } });
  it('one day missed: nothing goes off', () => {
    const s = withFridge(fullDay(newState(), '2026-12-01'));
    expect(spoil(s, at('2026-12-03'), spoilsAt).lost).toEqual([]);
  });
  it('two days: meat, fish and fresh dairy; three: all the fresh food. The cupboard stays', () => {
    const s = withFridge(fullDay(newState(), '2026-12-01'));
    const two = spoil(s, at('2026-12-04'), spoilsAt);
    expect(two.lost.sort()).toEqual(['mozzarella', 'steak']);
    expect(two.state.pantry).toEqual({ carrot: 1, egg: 3, rice: 2 });
    const three = spoil(two.state, at('2026-12-05'), spoilsAt);
    expect(three.lost.sort()).toEqual(['carrot', 'egg']);
    expect(three.state.pantry).toEqual({ rice: 2 });
  });
  it('once per absence: what she buys afterwards does not go off again the same way', () => {
    const s = withFridge(fullDay(newState(), '2026-12-01'));
    const first = spoil(s, at('2026-12-04'), spoilsAt);
    const restocked = { ...first.state, pantry: { ...first.state.pantry, steak: 1 } };
    expect(spoil(restocked, at('2026-12-04', 21), spoilsAt).lost).toEqual([]);
  });
});

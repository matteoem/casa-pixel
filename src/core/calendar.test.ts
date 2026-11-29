import { describe, expect, it } from 'vitest';
import { addQuizAnswers, CALL_REWARD, callHim, eatMeal, gameNowOf, MAX_DAYS_PER_REAL_DAY, mealDue, quickMeal, quizToday, sleep } from './calendar';
import { newState, type GameState } from './state';
import { dayKey, isWeekend } from './time';

const real = (d: number, h = 21) => new Date(2026, 11, d, h);

describe('game calendar', () => {
  it('starts on day 1, in the morning, with lunch to cook', () => {
    const s = newState();
    expect(s.calendar.day).toBe(1);
    expect(s.calendar.phase).toBe('mattina');
    expect(mealDue(s.calendar)).toBe('pranzo');
  });

  it('meals move the day on: lunch -> afternoon, dinner -> evening; nothing to eat in the evening', () => {
    let s = eatMeal(newState(), 'pranzo');
    expect(s.calendar.phase).toBe('pomeriggio');
    expect(mealDue(s.calendar)).toBe('cena');
    expect(eatMeal(s, 'pranzo')).toBe(s); // not lunch time any more
    s = eatMeal(s, 'cena');
    expect(s.calendar.phase).toBe('sera');
    expect(mealDue(s.calendar)).toBeNull();
  });

  it('sleeping is possible only in the evening, and starts the next morning', () => {
    const morning = sleep(newState(), real(1));
    expect(morning.ok).toBe('not-yet');
    const evening = eatMeal(eatMeal(newState(), 'pranzo'), 'cena');
    const r = sleep(evening, real(1));
    expect(r.ok).toBe('ok');
    expect(r.state.calendar).toMatchObject({ day: 2, phase: 'mattina' });
  });

  it(`at most ${MAX_DAYS_PER_REAL_DAY} new game days per real day; the next real day it works again`, () => {
    const toEvening = (s: GameState) => eatMeal(eatMeal(s, 'pranzo'), 'cena');
    let s = newState();
    for (let i = 0; i < MAX_DAYS_PER_REAL_DAY; i++) {
      const r = sleep(toEvening(s), real(1));
      expect(r.ok).toBe('ok');
      s = r.state;
    }
    const tired = sleep(toEvening(s), real(1, 23));
    expect(tired.ok).toBe('tired');
    expect(tired.state.calendar.day).toBe(s.calendar.day);
    expect(sleep(toEvening(s), real(2)).ok).toBe('ok');
  });

  it('each game day has its own date for the day-based things (chores, dirt, events), weekends included', () => {
    const d1 = gameNowOf({ ...newState().calendar, day: 1 });
    const d2 = gameNowOf({ ...newState().calendar, day: 2 });
    expect(dayKey(d1)).not.toBe(dayKey(d2));
    const weekends = Array.from({ length: 7 }, (_, i) => isWeekend(gameNowOf({ ...newState().calendar, day: i + 1 })));
    expect(weekends.filter(Boolean)).toHaveLength(2);
  });

  it('the phase sets the light: evening is evening', () => {
    expect(gameNowOf({ ...newState().calendar, phase: 'mattina' }).getHours()).toBeLessThan(12);
    expect(gameNowOf({ ...newState().calendar, phase: 'sera' }).getHours()).toBeGreaterThanOrEqual(18);
  });

  it('quiz answers count for the "10 quiz" quest of the game day', () => {
    let s = addQuizAnswers(newState(), 6);
    s = addQuizAnswers(s, 5);
    expect(quizToday(s)).toBe(11);
    const next = sleep(eatMeal(eatMeal(s, 'pranzo'), 'cena'), real(1)).state;
    expect(quizToday(next)).toBe(0);
  });
});

describe('quick meal and phone call', () => {
  it('cooking quickly still is the meal: same reward without stars, and the day moves on', () => {
    const r = quickMeal(newState(), 'pranzo');
    expect(r.reward).toEqual({ xp: 8, coins: 3 });
    expect(r.state.calendar.phase).toBe('pomeriggio');
    expect(quickMeal(r.state, 'pranzo').reward).toBeNull();
  });

  it('calling him: a small reward once per game day, and the "chiama" quest if it is today', () => {
    const t = gameNowOf(newState().calendar);
    const r = callHim(newState(), t);
    expect(r.reward).toEqual(CALL_REWARD);
    expect(callHim(r.state, t).reward).toBeNull();
    expect(r.state.calledDay).toBe(1);
  });
});

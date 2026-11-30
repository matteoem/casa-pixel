import { describe, expect, it } from 'vitest';
import { claimStreakRewards, STREAK_REWARDS, streakOf } from './streak';
import { applyScheda, newState } from './state';
import { recordAnswers } from './stats';

const days = (from: string, n: number, skip: number[] = []): string[] => {
  const out: string[] = [];
  const d0 = new Date(`${from}T12:00:00Z`);
  for (let i = 0; i < n; i++) {
    if (skip.includes(i)) continue;
    const d = new Date(d0.getTime() + i * 86400000);
    out.push(d.toISOString().slice(0, 10));
  }
  return out;
};

describe('the streak: days in a row with the 10 quizzes', () => {
  it('counts the days in a row up to today; today not done yet does not break it', () => {
    expect(streakOf(days('2026-12-01', 3), '2026-12-03')).toMatchObject({ current: 3, doneToday: true });
    expect(streakOf(days('2026-12-01', 3), '2026-12-04')).toMatchObject({ current: 3, doneToday: false });
  });
  it('a missed day with no joker starts again', () => {
    expect(streakOf(['2026-12-01', '2026-12-02', '2026-12-04'], '2026-12-04').current).toBe(1);
    expect(streakOf(days('2026-12-01', 3), '2026-12-05').current).toBe(0);
  });
  it('7 days in a row earn a joker, that saves one missed day (at most 2 kept)', () => {
    const week = days('2026-12-01', 7);
    expect(streakOf(week, '2026-12-07').jokers).toBe(1);
    // day 8 missed, day 9 done: the joker covers it, the streak goes on
    const s = streakOf([...week, '2026-12-09'], '2026-12-09');
    expect(s).toMatchObject({ current: 8, jokers: 0 });
    expect(streakOf(days('2026-12-01', 28), '2026-12-28').jokers).toBe(2);
  });
  it('remembers the best streak', () => {
    expect(streakOf([...days('2026-12-01', 5), '2026-12-10'], '2026-12-10')).toMatchObject({ current: 1, best: 5 });
  });
});

describe('the days are recorded when the day is full (10 quizzes and a scheda)', () => {
  it('reaching the goal marks the real day; every quiz counts in the total', () => {
    const now = new Date(2026, 11, 3, 18);
    let s = recordAnswers(applyScheda(newState(), 3, now).state, { '1': { answered: 6, wrong: 1 } }, now);
    expect(s.streakDays).toEqual([]);
    s = recordAnswers(s, { '2': { answered: 5, wrong: 0 } }, now);
    expect(s.streakDays).toEqual(['2026-12-03']);
    s = recordAnswers(s, { '2': { answered: 5, wrong: 0 } }, now);
    expect(s.streakDays).toEqual(['2026-12-03']);
    expect(s.quizTotal).toBe(16);
  });
});

describe('streak rewards', () => {
  it('each milestone reached sends its unique piece once, as a parcel', () => {
    const s = { ...newState(), streakDays: days('2026-12-01', 5) };
    const r = claimStreakRewards(s, new Date(2026, 11, 5, 20));
    expect(r.newly).toEqual([2, 5]);
    expect(r.state.parcels.map((p) => p.sprite)).toEqual(STREAK_REWARDS.filter((x) => x.days <= 5).map((x) => x.sprite));
    expect(claimStreakRewards(r.state, new Date(2026, 11, 5, 21)).newly).toEqual([]);
  });
});

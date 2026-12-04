import { describe, expect, it } from 'vitest';
import { claimStreakReward, STREAK_REWARDS, streakOf } from './streak';
import { applyScheda, newState, QUIZ_GOAL } from './state';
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

describe('the streak: days in a row with the quizzes', () => {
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
  it('a joker given as a prize is one more, even past the 2 kept, from the day it was given', () => {
    const month = days('2026-12-01', 28);
    expect(streakOf(month, '2026-12-28').jokers).toBe(2);
    expect(streakOf(month, '2026-12-28', ['2026-12-28']).jokers).toBe(3);
    // given on the 10th: it is there from the 10th on, not before
    expect(streakOf(days('2026-12-01', 9), '2026-12-09', ['2026-12-10']).jokers).toBe(1);
    // it saves a missed day like any other
    const s = streakOf([...days('2026-12-01', 10), '2026-12-12'], '2026-12-12', ['2026-12-10']);
    expect(s).toMatchObject({ current: 11, jokers: 1 });
  });
  it('remembers the best streak', () => {
    expect(streakOf([...days('2026-12-01', 5), '2026-12-10'], '2026-12-10')).toMatchObject({ current: 1, best: 5 });
  });
});

describe('the days are recorded when the day is full (the quizzes and a scheda)', () => {
  it('reaching the goal marks the real day; every quiz counts in the total', () => {
    const now = new Date(2026, 11, 3, 18);
    let s = recordAnswers(applyScheda(newState(), 3, now).state, { '1': { answered: 6, wrong: 1 } }, now);
    expect(s.streakDays).toEqual([]);
    s = recordAnswers(s, { '2': { answered: QUIZ_GOAL - 6, wrong: 0 } }, now);
    expect(s.streakDays).toEqual(['2026-12-03']);
    s = recordAnswers(s, { '2': { answered: 5, wrong: 0 } }, now);
    expect(s.streakDays).toEqual(['2026-12-03']);
    expect(s.quizTotal).toBe(QUIZ_GOAL + 5);
  });
});

describe('the prizes of the streak', () => {
  const withStreak = (n: number) => ({ ...newState(), streakDays: days('2026-12-01', n) });
  const at = (n: number) => new Date(2026, 11, n, 18);

  it('are at 2, 5, 10, 21 and 30 days', () => {
    expect(STREAK_REWARDS.map((r) => r.days)).toEqual([2, 5, 10, 21, 30]);
  });
  it('5 days: a fishing ticket, kept until she uses it', () => {
    const r = claimStreakReward(withStreak(5), 5, at(5));
    expect(r?.state.fishTickets).toBe(1);
    expect(r?.state.streakRewards).toEqual([5]);
    expect(r?.reward.gifts).toEqual([{ kind: 'ticket' }]);
  });
  it('10 days: a joker for the streak, from that day', () => {
    const r = claimStreakReward(withStreak(10), 10, at(10));
    expect(r?.state.jokerGifts).toEqual(['2026-12-10']);
  });
  it('21 days: two pieces, both into the backpack', () => {
    const r = claimStreakReward(withStreak(21), 21, at(21));
    expect(r?.reward.gifts.map((g) => (g.kind === 'piece' ? g.sprite : g.kind))).toEqual(['gen:brazier', 'gen:pedestal']);
    expect(r?.state.home?.backpack.map((p) => p.sprite)).toEqual(['gen:brazier', 'gen:pedestal']);
  });
  it('30 days: a song, hers from then on (a surprise until opened)', () => {
    const r = claimStreakReward(withStreak(30), 30, at(30));
    expect(r?.state.owned).toContain('music:sorpresa');
    expect(STREAK_REWARDS.at(-1)?.name).toBe('Una sorpresa speciale');
  });
  it('nothing before the day, nothing twice', () => {
    expect(claimStreakReward(withStreak(4), 5, at(4))).toBeNull();
    const once = claimStreakReward(withStreak(5), 5, at(5))!.state;
    expect(claimStreakReward(once, 5, at(5))).toBeNull();
  });
});

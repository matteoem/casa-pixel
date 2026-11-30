import { describe, expect, it } from 'vitest';
import { applyChore, applyScheda, markTipSeen, newState, questsForDay, questStatus } from './state';

const evening = new Date(2026, 11, 1, 19, 0);
const later = new Date(2026, 11, 1, 21, 0);
const nextDay = new Date(2026, 11, 2, 19, 0);

describe('registering a scheda', () => {
  it('adds XP and coins, and the first one of the day gets the bonus', () => {
    const s0 = newState();
    const r1 = applyScheda(s0, 5, evening);
    const r2 = applyScheda(r1.state, 5, later);
    expect(r1.reward.xp).toBeGreaterThan(r2.reward.xp);
    expect(r2.state.xp).toBe(r1.reward.xp + r2.reward.xp);
    expect(r2.state.schede).toHaveLength(2);
  });

  it('reports the level up', () => {
    const r = applyScheda(applyScheda(newState(), 2, evening).state, 2, later);
    expect(r.levelUp).toBe(2);
  });

  it('does not mutate the previous state', () => {
    const s0 = newState();
    applyScheda(s0, 5, evening);
    expect(s0.xp).toBe(0);
  });

  it('rejects impossible error counts', () => {
    expect(() => applyScheda(newState(), -1, evening)).toThrow();
    expect(() => applyScheda(newState(), 31, evening)).toThrow();
  });
});

describe('daily quests', () => {
  it('every day: the scheda as main quest, the quizzes, the vacuuming and 2 more chores (all 3 at the weekend), the same all day long', () => {
    const q = questsForDay('2026-12-01');
    expect(q.map((x) => x.id).slice(0, 3)).toEqual(['scheda', 'quiz', 'pulire']);
    expect(q).toHaveLength(5);
    expect(questsForDay('2026-12-05', true)).toHaveLength(6);
    expect(questsForDay('2026-12-01')).toEqual(q);
  });

  it('different days get different chores (at least sometimes)', () => {
    const days = ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05'];
    const sets = new Set(days.map((d) => questsForDay(d).map((x) => x.id).join(',')));
    expect(sets.size).toBeGreaterThan(1);
  });

  it('a chore can be done once per day and gives its reward; the next day it is fresh', () => {
    const day = questsForDay('2026-12-01');
    const chore = day[1];
    if (!chore) throw new Error('no chore');
    const r = applyChore(newState(), chore.id, evening);
    expect(r.ok).toBe(true);
    expect(r.state.xp).toBeGreaterThan(0);
    expect(applyChore(r.state, chore.id, later).ok).toBe(false);
    expect(applyChore(r.state, chore.id, nextDay).ok).toBe(true);
  });

  it('quest status marks the scheda done after one is registered today', () => {
    const s = applyScheda(newState(), 4, evening).state;
    const status = questStatus(s, evening);
    expect(status.find((q) => q.id === 'scheda')?.done).toBe(true);
    expect(questStatus(s, nextDay).find((q) => q.id === 'scheda')?.done).toBe(false);
  });
});

describe('first-time tips', () => {
  it('a tip is new only the first time, and stays seen', () => {
    const a = markTipSeen(newState(), 'cucina');
    expect(a.first).toBe(true);
    const b = markTipSeen(a.state, 'cucina');
    expect(b.first).toBe(false);
    expect(b.state).toBe(a.state);
    expect(markTipSeen(b.state, 'scheda-gioco').first).toBe(true);
  });
});

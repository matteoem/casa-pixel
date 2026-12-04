import { describe, expect, it } from 'vitest';
import { ROOMS } from '../world/rooms';
import { toCollect } from './collect';
import { homeOf } from './home';
import { claimSpecial, claimTree } from './ornaments';
import { newState, QUIZ_GOAL, type GameState } from './state';
import { claimStreakReward, dueStreakRewards, STREAK_REWARDS } from './streak';
import { dayKey } from './time';

const days = (from: string, n: number): string[] =>
  Array.from({ length: n }, (_, i) => new Date(new Date(`${from}T12:00:00Z`).getTime() + i * 86400000).toISOString().slice(0, 10));
const at = (y: number, m: number, d: number) => new Date(y, m, d, 18);
const quizzed = (s: GameState, t: Date, n: number): GameState => ({ ...s, quizDays: { ...s.quizDays, [dayKey(t)]: { segnali: [n, 0] } } });

describe('the streak prizes wait to be collected', () => {
  it('a milestone reached is due until she collects it, then it is hers (a parcel) once', () => {
    const t = at(2026, 11, 5);
    const s = { ...newState(), streakDays: days('2026-12-01', 5) };
    expect(dueStreakRewards(s, t)).toEqual([2, 5]);
    const r = claimStreakReward(s, 2, t);
    if (!r) throw new Error('should be collected');
    // straight into the backpack (opened with the big show on the Calendar), new: the dot on Arreda
    expect(r.state.parcels).toEqual([]);
    expect(homeOf(r.state.home, ROOMS).backpack.map((p) => p.sprite)).toEqual([STREAK_REWARDS[0]?.sprite]);
    expect(r.state.newPieces).toEqual(homeOf(r.state.home, ROOMS).backpack.map((p) => p.uid));
    expect(dueStreakRewards(r.state, t)).toEqual([5]);
    expect(claimStreakReward(r.state, 2, t)).toBeNull();
  });

  it('a prize not reached yet cannot be collected', () => {
    const s = { ...newState(), streakDays: days('2026-12-01', 3) };
    expect(claimStreakReward(s, 5, at(2026, 11, 3))).toBeNull();
  });
});

describe('what is waiting to be collected (the gift on screen)', () => {
  it('nothing on a plain day', () => {
    expect(toCollect(newState(), at(2026, 10, 20))).toEqual([]);
  });

  it("today's advent box once the quizzes are done", () => {
    const t = at(2026, 11, 3);
    // the tree already taken (it waits on its own from the 1st)
    const s = { ...newState(), tree: { ...newState().tree, given: true } };
    expect(toCollect(quizzed(s, t, 9), t)).toEqual([]);
    expect(toCollect(quizzed(s, t, QUIZ_GOAL), t)).toEqual([{ kind: 'advent' }]);
  });

  it('the streak prizes reached and the stamp of a full day, until seen', () => {
    const t = at(2026, 10, 5);
    const s = { ...newState(), streakDays: days('2026-11-01', 5) };
    expect(toCollect(s, t)).toEqual([{ kind: 'stamp' }, { kind: 'streak', days: 2 }, { kind: 'streak', days: 5 }]);
    expect(toCollect({ ...s, stampSeen: '2026-11-05', streakRewards: [2, 5] }, t)).toEqual([]);
  });
});

describe('the tree and its specials wait too', () => {
  it('the tree, from the 1st of December until she takes it', () => {
    const t = at(2026, 11, 3);
    expect(toCollect(newState(), t)).toContainEqual({ kind: 'tree' });
    const s = claimTree(newState(), t)!;
    expect(toCollect(s, t)).not.toContainEqual({ kind: 'tree' });
  });

  it("today's special once the day is full, and a photo left after the 24th", () => {
    const t = at(2026, 11, 3);
    const s = { ...claimTree(newState(), t)!, streakDays: [dayKey(t)] };
    expect(toCollect(s, t)).toContainEqual({ kind: 'special' });
    expect(toCollect(claimSpecial(s, t, [])!.state, t)).not.toContainEqual({ kind: 'special' });
    const late = at(2026, 11, 27);
    const s2 = { ...claimTree(newState(), late)!, streakDays: [dayKey(late)] };
    expect(toCollect(s2, late, ['mare'])).toContainEqual({ kind: 'special' });
    expect(toCollect(s2, late, [])).not.toContainEqual({ kind: 'special' });
  });
});

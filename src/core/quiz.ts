import type { GameState } from './state';
import { dayKey } from './time';

/**
 * Practice reward (the "Allenamento" app): full for the first session of the (real) day, half
 * for the 2nd and 3rd, then it is just practice. Quizzes always earn something, without farming.
 */
export function minigameReward(correct: number): { xp: number; coins: number } {
  return { xp: 2 + correct * 2, coins: 1 + correct };
}

export const PRACTICE_REWARDED_PER_DAY = 3;

export function applyMinigame(
  state: GameState,
  correct: number,
  now: Date,
): { state: GameState; reward: { xp: number; coins: number } | null } {
  const day = dayKey(now);
  const done = state.practiceToday?.day === day ? state.practiceToday.count : 0;
  const practiceToday = { day, count: done + 1 };
  if (done >= PRACTICE_REWARDED_PER_DAY) return { state: { ...state, practiceToday }, reward: null };
  const full = minigameReward(correct);
  const reward = done === 0 ? full : { xp: Math.ceil(full.xp / 2), coins: Math.ceil(full.coins / 2) };
  return {
    state: { ...state, xp: state.xp + reward.xp, coins: state.coins + reward.coins, practiceToday },
    reward,
  };
}

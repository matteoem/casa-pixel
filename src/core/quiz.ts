import type { GameState } from './state';
import { dayKey } from './time';

/**
 * Daily practice reward (the "Cartelli" app): only the first game of the day earns coins and XP
 * (no farming); later games are practice.
 */
export function minigameReward(correct: number): { xp: number; coins: number } {
  return { xp: 2 + correct * 2, coins: 1 + correct };
}

export function applyMinigame(
  state: GameState,
  correct: number,
  now: Date,
): { state: GameState; reward: { xp: number; coins: number } | null } {
  const day = dayKey(now);
  if (state.lastMinigameDay === day) return { state, reward: null };
  const reward = minigameReward(correct);
  return {
    state: { ...state, xp: state.xp + reward.xp, coins: state.coins + reward.coins, lastMinigameDay: day },
    reward,
  };
}

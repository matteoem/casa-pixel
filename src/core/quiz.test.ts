import { describe, expect, it } from 'vitest';
import { applyMinigame, minigameReward } from './quiz';
import { newState } from './state';

describe('minigame rewards', () => {
  it('reward grows with right answers; zero right answers still gives something', () => {
    expect(minigameReward(5).coins).toBeGreaterThan(minigameReward(2).coins);
    expect(minigameReward(0).coins).toBeGreaterThan(0);
  });

  it('only the first game of the day is rewarded, the rest is practice', () => {
    const evening = new Date(2026, 11, 1, 19);
    const first = applyMinigame(newState(), 4, evening);
    expect(first.reward).not.toBeNull();
    expect(first.state.coins).toBeGreaterThan(0);
    const second = applyMinigame(first.state, 5, new Date(2026, 11, 1, 20));
    expect(second.reward).toBeNull();
    expect(second.state.coins).toBe(first.state.coins);
    const tomorrow = applyMinigame(second.state, 3, new Date(2026, 11, 2, 19));
    expect(tomorrow.reward).not.toBeNull();
  });
});

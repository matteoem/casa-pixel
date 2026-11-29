import { describe, expect, it } from 'vitest';
import { applyMinigame, minigameReward } from './quiz';
import { newState } from './state';

describe('minigame rewards', () => {
  it('reward grows with right answers; zero right answers still gives something', () => {
    expect(minigameReward(5).coins).toBeGreaterThan(minigameReward(2).coins);
    expect(minigameReward(0).coins).toBeGreaterThan(0);
  });

  it('practice pays in full the first time of the day, half the 2nd and 3rd, then it is just practice', () => {
    const at = (h: number) => new Date(2026, 11, 1, h);
    const full = minigameReward(5);
    let s = newState();
    const rewards = [];
    for (let i = 0; i < 4; i++) {
      const r = applyMinigame(s, 5, at(18 + i));
      s = r.state;
      rewards.push(r.reward);
    }
    expect(rewards[0]).toEqual(full);
    expect(rewards[1]).toEqual({ xp: Math.ceil(full.xp / 2), coins: Math.ceil(full.coins / 2) });
    expect(rewards[2]).toEqual(rewards[1]);
    expect(rewards[3]).toBeNull();
    expect(applyMinigame(s, 5, new Date(2026, 11, 2, 19)).reward).toEqual(full);
  });
});

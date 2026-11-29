import { describe, expect, it } from 'vitest';
import { CHORE_REWARD, levelForXp, progressInLevel, schedaReward, tutorialGift, xpForLevel } from './economy';

describe('levels', () => {
  it('level 1 at 0 XP, then each level costs 100 XP more than the previous one', () => {
    expect(levelForXp(0)).toBe(1);
    expect(xpForLevel(2)).toBe(100);
    expect(xpForLevel(3)).toBe(300);
    expect(xpForLevel(4)).toBe(600);
    expect(levelForXp(99)).toBe(1);
    expect(levelForXp(100)).toBe(2);
    expect(levelForXp(650)).toBe(4);
  });

  it('progress inside the current level', () => {
    expect(progressInLevel(150)).toEqual({ level: 2, into: 50, needed: 200 });
  });
});

describe('rewards', () => {
  it('a scheda is worth a lot, more if it is the first of the day or passed', () => {
    const plain = schedaReward(8, false);
    const first = schedaReward(8, true);
    const passed = schedaReward(2, false);
    expect(first.xp).toBeGreaterThan(plain.xp);
    expect(passed.xp).toBeGreaterThan(plain.xp);
    expect(passed.passed).toBe(true);
    expect(plain.passed).toBe(false);
  });

  it('errors never take anything away', () => {
    expect(schedaReward(30, false).xp).toBeGreaterThan(0);
    expect(schedaReward(30, false).coins).toBeGreaterThan(0);
  });

  it('first photo (level 2) within 2-3 schede, second (level 3) within about a week', () => {
    const firstDay = schedaReward(6, true).xp;
    expect(Math.ceil(xpForLevel(2) / firstDay)).toBeLessThanOrEqual(2);
    const perDay = schedaReward(6, true).xp + 2 * CHORE_REWARD.xp;
    expect(Math.ceil(xpForLevel(3) / perDay)).toBeLessThanOrEqual(7);
  });
});

describe('tutorial gift', () => {
  it('always lands her on level 2 after the first scheda, even a failed one', () => {
    const failed = schedaReward(30, true).xp;
    expect(levelForXp(failed + tutorialGift(failed).xp)).toBe(2);
  });

  it('is never less than 25 XP and 10 coins', () => {
    expect(tutorialGift(500)).toEqual({ xp: 25, coins: 10 });
    expect(tutorialGift(0).xp).toBe(100);
  });
});

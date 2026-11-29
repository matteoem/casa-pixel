/**
 * XP, levels and coins. Levels unlock photos and surprises; coins buy clothes and decorations.
 * Tuning: the first photo (level 2) arrives within 2 schede, the second (level 3) within a week.
 * Errors never take anything away.
 */

/** Total XP needed to reach `level`: 100, 300, 600, 1000, ... */
export function xpForLevel(level: number): number {
  return (100 * (level - 1) * level) / 2;
}

export function levelForXp(xp: number): number {
  let level = 1;
  while (xp >= xpForLevel(level + 1)) level++;
  return level;
}

export function progressInLevel(xp: number): { level: number; into: number; needed: number } {
  const level = levelForXp(xp);
  const base = xpForLevel(level);
  return { level, into: xp - base, needed: xpForLevel(level + 1) - base };
}

/** Passing threshold of the B licence quiz: at most 3 errors out of 30 (to be confirmed). */
export const PASS_MAX_ERRORS = 3;

export interface SchedaReward {
  readonly xp: number;
  readonly coins: number;
  readonly passed: boolean;
  readonly firstOfDay: boolean;
}

export function schedaReward(errors: number, firstOfDay: boolean): SchedaReward {
  const passed = errors <= PASS_MAX_ERRORS;
  return {
    xp: 40 + (firstOfDay ? 20 : 0) + (passed ? 15 : 0),
    coins: 10 + (passed ? 5 : 0),
    passed,
    firstOfDay,
  };
}

export const CHORE_REWARD = { xp: 8, coins: 3 } as const;

/** The gift at the end of the tutorial: at least enough to reach level 2 (and the first photo). */
export function tutorialGift(xp: number): { xp: number; coins: number } {
  return { xp: Math.max(25, xpForLevel(2) - xp), coins: 10 };
}

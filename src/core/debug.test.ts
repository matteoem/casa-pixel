import { describe, expect, it } from 'vitest';
import { RECIPE_BOOK, INGREDIENTS } from '../content/cookbook';
import { unlockedRecipes } from './cooking';
import { missingFor } from './pantry';
import { newState } from './state';
import { checkUnlocks, isUnlocked, UNLOCKS } from './unlocks';
import { unlockEverything } from './debug';

describe('unlockEverything (dev ?sblocca)', () => {
  const s = unlockEverything(newState(), RECIPE_BOOK, Object.keys(INGREDIENTS));

  it('opens every app and feature, with nothing left to announce', () => {
    for (const u of UNLOCKS) expect(isUnlocked(s, u.id), u.id).toBe(true);
    expect(checkUnlocks(s).newly).toEqual([]);
  });

  it('every recipe is cookable at level 1 with what is in the fridge', () => {
    expect(unlockedRecipes(RECIPE_BOOK, 1, s.bonusRecipes)).toHaveLength(RECIPE_BOOK.length);
    for (const r of RECIPE_BOOK) expect(missingFor(r, s.pantry), r.id).toEqual([]);
  });

  it('skips intro and tutorial and leaves money for the shop', () => {
    expect(s.introDone && s.tutorialDone).toBe(true);
    expect(s.coins).toBeGreaterThanOrEqual(500);
  });

  it('tops up rather than overwrites: more than the minimum is kept', () => {
    const rich = { ...newState(), coins: 9000, pantry: { pasta: 99 } };
    const r = unlockEverything(rich, RECIPE_BOOK, ['pasta', 'salt']);
    expect(r.coins).toBe(9000);
    expect(r.pantry.pasta).toBe(99);
    expect(r.pantry.salt).toBeGreaterThan(0);
  });
});

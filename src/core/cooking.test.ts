import { describe, expect, it } from 'vitest';
import { hasSprite } from '../art/sprites';
import { INGREDIENTS, RECIPE_BOOK } from '../content/cookbook';
import {
  applyCooking,
  cookBonus,
  cookLevelFor,
  cookXpForLevel,
  cutAccuracy,
  dishStars,
  heatAccuracy,
  pickAccuracy,
  pourAccuracy,
  starsFor,
  stirAccuracy,
  unlockedRecipes,
} from './cooking';
import { newState, questStatus, todaysQuests } from './state';

describe('step scoring: 1 to 3 stars, never less than 1', () => {
  it('stars from accuracy', () => {
    expect(starsFor(1)).toBe(3);
    expect(starsFor(0.86)).toBe(3);
    expect(starsFor(0.7)).toBe(2);
    expect(starsFor(0.2)).toBe(1);
    expect(starsFor(0)).toBe(1);
  });

  it('cut: how close each cut is to its dashed line', () => {
    expect(cutAccuracy([0, 0, 0])).toBe(1);
    expect(cutAccuracy([6, 6])).toBe(0);
    expect(cutAccuracy([0, 6])).toBe(0.5);
    expect(cutAccuracy([30])).toBe(0);
  });

  it('stir: full marks within par time, less when slower', () => {
    expect(stirAccuracy(3000, 4000)).toBe(1);
    expect(stirAccuracy(8000, 4000)).toBe(0.5);
  });

  it('pour: distance from the mark', () => {
    expect(pourAccuracy(0.6, 0.6)).toBe(1);
    expect(pourAccuracy(0.9, 0.6)).toBe(0);
    expect(pourAccuracy(0.5, 0.6)).toBeCloseTo(0.6);
  });

  it('heat: share of time in the green zone', () => {
    expect(heatAccuracy(4000, 5000)).toBe(0.8);
    expect(heatAccuracy(0, 0)).toBe(1);
  });

  it('pick: each wrong ingredient costs a bit', () => {
    expect(pickAccuracy(0)).toBe(1);
    expect(pickAccuracy(1)).toBeCloseTo(0.7);
    expect(pickAccuracy(9)).toBe(0);
  });

  it('dish: average of the steps, rounded; bonus coins only for good dishes', () => {
    expect(dishStars([3, 3, 2])).toBe(3);
    expect(dishStars([1, 2, 2, 1])).toBe(2);
    expect(dishStars([])).toBe(1);
    expect([1, 2, 3].map(cookBonus)).toEqual([0, 1, 3]);
  });
});

describe('recipe book data', () => {
  it('every recipe: 3-5 steps, starts by picking, known ingredients, cut/pour on its own ingredients', () => {
    const ids = new Set<string>();
    for (const r of RECIPE_BOOK) {
      expect(ids.has(r.id), r.id).toBe(false);
      ids.add(r.id);
      expect(r.steps.length, r.id).toBeGreaterThanOrEqual(3);
      expect(r.steps.length, r.id).toBeLessThanOrEqual(5);
      expect(r.steps[0]?.kind, r.id).toBe('pick');
      expect(r.ingredients.length, r.id).toBeGreaterThanOrEqual(2);
      for (const i of r.ingredients) expect(INGREDIENTS[i], `${r.id}: ${i}`).toBeDefined();
      for (const s of r.steps) if (s.kind === 'cut' || s.kind === 'pour') expect(r.ingredients, `${r.id}: ${s.ingredient}`).toContain(s.ingredient);
      expect(r.unlock, r.id).toBeGreaterThanOrEqual(1);
    }
  });

  it('every ingredient and every recipe has its sprite', () => {
    for (const id of Object.keys(INGREDIENTS)) expect(hasSprite('ingredients', id), id).toBe(true);
    for (const r of RECIPE_BOOK) expect(hasSprite('dishes', r.id), r.id).toBe(true);
  });

  it('the new dishes are in the book: pizza, carbonara, amatriciana, ramen, cakes', () => {
    const ids = RECIPE_BOOK.map((r) => r.id);
    for (const id of ['pizza', 'carbonara', 'amatriciana', 'ramen', 'riso-zucchine', 'polpette', 'torta-cioccolato', 'torta-fragole']) expect(ids, id).toContain(id);
  });

  it('there is always something to cook at the start, and more to unlock later', () => {
    expect(unlockedRecipes(RECIPE_BOOK, 1).length).toBeGreaterThanOrEqual(3);
    expect(unlockedRecipes(RECIPE_BOOK, 1).length).toBeLessThan(RECIPE_BOOK.length);
  });
});

describe('cooking level', () => {
  it('grows with the stars earned at the stove', () => {
    expect(cookLevelFor(0)).toBe(1);
    expect(cookLevelFor(cookXpForLevel(2) - 1)).toBe(1);
    expect(cookLevelFor(cookXpForLevel(2))).toBe(2);
    expect(cookXpForLevel(3)).toBeGreaterThan(cookXpForLevel(2));
  });
});

/** An evening whose quests include the given chore. */
function dayWith(chore: string): Date {
  for (let d = 1; d < 60; d++) {
    const t = new Date(2026, 10, d, 20);
    if (todaysQuests(t).some((q) => q.id === chore)) return t;
  }
  throw new Error(`no day with ${chore}`);
}

describe('applyCooking', () => {
  const recipe = RECIPE_BOOK[0]?.id ?? '';

  it('completes the cooking quest of the day with its reward plus the bonus', () => {
    const t = dayWith('cena');
    const r = applyCooking(newState(), { recipeId: recipe, stepStars: [3, 3, 3] }, 'cena', t);
    expect(questStatus(r.state, t).find((q) => q.id === 'cena')?.done).toBe(true);
    expect(r.reward).toEqual({ xp: 8, coins: 3 + 3 });
    expect(r.state.cookBook[recipe]).toEqual({ best: 3, times: 1 });
    expect(r.state.cookXp).toBe(9);
  });

  it('cooking just for fun: no reward, but the recipe book and the cooking level still grow', () => {
    const t = dayWith('cena');
    const once = applyCooking(newState(), { recipeId: recipe, stepStars: [2, 2, 1] }, null, t);
    expect(once.reward).toBeNull();
    expect(once.state.coins).toBe(0);
    const twice = applyCooking(once.state, { recipeId: recipe, stepStars: [3, 3, 3] }, null, t);
    expect(twice.state.cookBook[recipe]).toEqual({ best: 3, times: 2 });
    expect(twice.state.cookXp).toBe(5 + 9);
  });

  it('announces a new cooking level', () => {
    const t = dayWith('cena');
    const s = { ...newState(), cookXp: cookXpForLevel(2) - 2 };
    expect(applyCooking(s, { recipeId: recipe, stepStars: [1, 1] }, null, t).cookLevelUp).toBe(2);
    expect(applyCooking(newState(), { recipeId: recipe, stepStars: [1] }, null, t).cookLevelUp).toBeNull();
  });

  it('a chore already done today is not paid twice', () => {
    const t = dayWith('cena');
    const first = applyCooking(newState(), { recipeId: recipe, stepStars: [3] }, 'cena', t).state;
    expect(applyCooking(first, { recipeId: recipe, stepStars: [3] }, 'cena', t).reward).toBeNull();
  });

  it('cooking for real uses the fresh ingredients in the fridge', () => {
    const t = dayWith('cena');
    const book = RECIPE_BOOK.find((r) => r.id === 'peanut-noodles');
    if (!book) throw new Error('missing recipe');
    const s = { ...newState(), pantry: { noodles: 2, peanutButter: 1, soySauce: 1, springOnion: 1 } };
    const r = applyCooking(s, { recipeId: book.id, stepStars: [3], uses: book }, null, t);
    expect(r.state.pantry).toEqual({ noodles: 1 });
  });
});

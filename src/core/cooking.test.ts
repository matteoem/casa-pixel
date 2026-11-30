import { describe, expect, it } from 'vitest';
import { mealDue } from './calendar';
import type { GameState } from './state';
import { missingFor } from './pantry';
import { hasSprite } from '../art/sprites';
import { INGREDIENTS, RECIPE_BOOK, SPOILS_AFTER } from '../content/cookbook';
import {
  applyCooking,
  cookBonus,
  cookLevelFor,
  cookXpForLevel,
  cutAccuracy,
  garnishAccuracy,
  medalFor,
  rollAccuracy,
  stageSprite,
  stepsToPlay,
  seasonAccuracy,
  timingAccuracy,
  zoneAccuracy,
  dishStars,
  heatAccuracy,
  pickAccuracy,
  pourAccuracy,
  starsFor,
  stirAccuracy,
  unlockedRecipes,
} from './cooking';
import { newState } from './state';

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
  it('every recipe: 3-8 steps, starts by picking, known ingredients, steps use its own ingredients', () => {
    const ids = new Set<string>();
    for (const r of RECIPE_BOOK) {
      expect(ids.has(r.id), r.id).toBe(false);
      ids.add(r.id);
      expect(r.steps.length, r.id).toBeGreaterThanOrEqual(3);
      expect(r.steps.length, r.id).toBeLessThanOrEqual(8);
      expect(r.steps[0]?.kind, r.id).toBe('pick');
      expect(r.ingredients.length, r.id).toBeGreaterThanOrEqual(2);
      for (const i of r.ingredients) expect(INGREDIENTS[i], `${r.id}: ${i}`).toBeDefined();
      for (const s of r.steps) {
        if (s.optional) continue; // an optional extra (parmesan on pasta) is not part of the shopping
        if ('ingredient' in s && s.ingredient) expect(r.ingredients, `${r.id}: ${s.ingredient}`).toContain(s.ingredient);
        if ('ingredients' in s) for (const i of s.ingredients) expect(r.ingredients, `${r.id}: ${i}`).toContain(i);
      }
      expect(r.unlock, r.id).toBeGreaterThanOrEqual(1);
    }
  });

  it('every ingredient and every recipe has its sprite', () => {
    for (const id of Object.keys(INGREDIENTS)) expect(hasSprite('ingredients', id), id).toBe(true);
    // what goes off when she stays away is a real ingredient
    for (const id of Object.keys(SPOILS_AFTER)) expect(INGREDIENTS[id], id).toBeDefined();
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

const t = new Date(2026, 10, 30, 20);

describe('applyCooking', () => {
  const recipe = RECIPE_BOOK[0]?.id ?? '';

  it('the meal of the phase: reward plus bonus, and the day moves on', () => {
    const r = applyCooking(newState(), { recipeId: recipe, stepStars: [3, 3, 3] }, 'pranzo', t);
    expect(r.reward).toEqual({ xp: 8, coins: 3 + 3 });
    expect(r.state.calendar.phase).toBe('pomeriggio');
    expect(r.state.cookBook[recipe]).toEqual({ best: 3, times: 1 });
    expect(r.state.cookXp).toBe(9);
  });

  it('cooking just for fun (or not the meal of the phase): no reward, but the book and the cooking level grow', () => {
    const once = applyCooking(newState(), { recipeId: recipe, stepStars: [2, 2, 1] }, null, t);
    expect(once.reward).toBeNull();
    expect(once.state.coins).toBe(0);
    expect(once.state.calendar.phase).toBe('mattina');
    const wrongMeal = applyCooking(once.state, { recipeId: recipe, stepStars: [3, 3, 3] }, 'cena', t);
    expect(wrongMeal.reward).toBeNull();
    expect(wrongMeal.state.cookBook[recipe]).toEqual({ best: 3, times: 2 });
    expect(wrongMeal.state.cookXp).toBe(5 + 9);
  });

  it('announces a new cooking level', () => {
    const s = { ...newState(), cookXp: cookXpForLevel(2) - 2 };
    expect(applyCooking(s, { recipeId: recipe, stepStars: [1, 1] }, null, t).cookLevelUp).toBe(2);
    expect(applyCooking(newState(), { recipeId: recipe, stepStars: [1] }, null, t).cookLevelUp).toBeNull();
  });

  it('the same meal is not paid twice', () => {
    const first = applyCooking(newState(), { recipeId: recipe, stepStars: [3] }, 'pranzo', t).state;
    expect(applyCooking(first, { recipeId: recipe, stepStars: [3] }, 'pranzo', t).reward).toBeNull();
  });

  it('cooking for real uses the fresh ingredients in the fridge', () => {
    const book = RECIPE_BOOK.find((r) => r.id === 'peanut-noodles');
    if (!book) throw new Error('missing recipe');
    const s = { ...newState(), pantry: { noodles: 2, peanutButter: 1, soySauce: 1, springOnion: 1 } };
    const r = applyCooking(s, { recipeId: book.id, stepStars: [3], uses: book }, null, t);
    expect(r.state.pantry).toEqual({ noodles: 1 });
  });
});

describe('new gestures: scoring', () => {
  it('zone: full marks inside, fading outside (browning, creaming off the heat, draining)', () => {
    expect(zoneAccuracy(0.6, 0.5, 0.7)).toBe(1);
    expect(zoneAccuracy(0.775, 0.5, 0.7)).toBeCloseTo(0.5);
    expect(zoneAccuracy(1, 0.5, 0.7)).toBe(0);
  });

  it('timing taps (eggs, meatballs): how close each tap was to the beat', () => {
    expect(timingAccuracy([0, 0])).toBe(1);
    expect(timingAccuracy([0.1, 0.3])).toBeCloseTo(0.5);
  });

  it('garnish: toppings spread evenly over the four quarters', () => {
    expect(garnishAccuracy([2, 2, 2, 2])).toBe(1);
    expect(garnishAccuracy([8, 0, 0, 0])).toBe(0);
    expect(garnishAccuracy([3, 2, 2, 1])).toBeCloseTo(0.75);
  });

  it('season: the right number of shakes', () => {
    expect(seasonAccuracy(3, 3)).toBe(1);
    expect(seasonAccuracy(4, 3)).toBeCloseTo(2 / 3);
    expect(seasonAccuracy(9, 3)).toBe(0);
  });

  it('roll the dough: how much of the circle is covered', () => {
    expect(rollAccuracy(0.95)).toBe(1);
    expect(rollAccuracy(0.6)).toBeCloseTo(0.5);
  });

  it('medal: gold for a near-perfect dish, silver for a good one, bronze otherwise', () => {
    expect(medalFor([3, 3, 3, 3, 2])).toBe('oro');
    expect(medalFor([2, 2, 3, 2])).toBe('argento');
    expect(medalFor([1, 2, 1])).toBe('bronzo');
  });
});

describe('recipes faithful to the real procedure (first five)', () => {
  it('carbonara, amatriciana, pizza, ramen and chocolate cake have 6-8 steps with the new gestures', () => {
    const kinds = (id: string) => RECIPE_BOOK.find((r) => r.id === id)?.steps.map((s) => s.kind) ?? [];
    for (const id of ['carbonara', 'amatriciana', 'pizza', 'ramen', 'torta-cioccolato']) {
      expect(kinds(id).length, id).toBeGreaterThanOrEqual(6);
    }
    expect(kinds('carbonara')).toEqual(expect.arrayContaining(['brown', 'crack', 'whisk', 'grate', 'drain', 'cream']));
    expect(kinds('pizza')).toEqual(expect.arrayContaining(['shape', 'roll', 'garnish']));
  });
});

describe('variety: no recipe is a monotonous chore', () => {
  const BASIC = new Set(['pick', 'cut', 'pour', 'heat', 'stir']);
  it('never the same gesture twice in a row', () => {
    for (const r of RECIPE_BOOK) {
      r.steps.forEach((s, i) => {
        if (i > 0) expect(s.kind, `${r.id} step ${i + 1}`).not.toBe(r.steps[i - 1]?.kind);
      });
    }
  });

  it('every recipe, even the first ones, has at least one special gesture', () => {
    for (const r of RECIPE_BOOK) expect(r.steps.some((s) => !BASIC.has(s.kind)), r.id).toBe(true);
  });

  it('the slow flame step at most once per recipe, and short', () => {
    for (const r of RECIPE_BOOK) {
      const heats = r.steps.filter((s) => s.kind === 'heat');
      expect(heats.length, r.id).toBeLessThanOrEqual(1);
      for (const h of heats) if (h.kind === 'heat') expect(h.seconds, r.id).toBeLessThanOrEqual(5);
    }
  });

  it('the basic gestures are under half of the cooking steps (picking aside: it is skipped once a dish comes out well)', () => {
    const all = RECIPE_BOOK.flatMap((r) => r.steps).filter((s) => s.kind !== 'pick');
    expect(all.filter((s) => BASIC.has(s.kind)).length / all.length).toBeLessThan(0.5);
  });

  it('a recipe already cooked well (2+ stars) skips picking the ingredients', () => {
    const carbonara = RECIPE_BOOK.find((r) => r.id === 'carbonara') as (typeof RECIPE_BOOK)[number];
    expect(stepsToPlay(carbonara, undefined)[0]?.kind).toBe('pick');
    expect(stepsToPlay(carbonara, { best: 1, times: 3 })[0]?.kind).toBe('pick');
    expect(stepsToPlay(carbonara, { best: 2, times: 1 })).toEqual(carbonara.steps.slice(1));
  });
});

describe('the dish builds up, step by step', () => {
  it('every recipe ends on a plate, and every stage has its picture', () => {
    for (const r of RECIPE_BOOK) {
      const stages = r.steps.filter((s) => s.stage);
      expect(stages.length, r.id).toBeGreaterThanOrEqual(1);
      for (const s of stages) {
        const [group, name] = stageSprite(r.id, s.stage as string);
        expect(hasSprite(group, name), `${r.id}: ${s.stage}`).toBe(true);
      }
    }
  });

  it('toppings are real little pieces, not whole ingredients', () => {
    for (const r of RECIPE_BOOK)
      for (const s of r.steps) if (s.kind === 'garnish') for (const i of s.ingredients) expect(hasSprite('pieces', i), `${r.id}: ${i}`).toBe(true);
  });

  it('pasta in bianco: parmesan on top only if there is some, and it stays cookable with an empty fridge', () => {
    const pasta = RECIPE_BOOK.find((r) => r.id === 'pasta-bianco') as (typeof RECIPE_BOOK)[number];
    expect(missingFor(pasta, {})).toEqual([]);
    expect(stepsToPlay(pasta, undefined, {}).some((s) => s.kind === 'grate')).toBe(false);
    expect(stepsToPlay(pasta, undefined, { parmesan: 1 }).at(-1)?.kind).toBe('grate');
  });

  it('the couscous with chickpeas, cherry tomatoes and pesto is in the book from the start', () => {
    const r = RECIPE_BOOK.find((x) => x.id === 'couscous-pesto');
    expect(r?.unlock).toBe(1);
    expect(r?.ingredients).toEqual(expect.arrayContaining(['couscous', 'chickpeas', 'tomato', 'pesto']));
    expect(r?.steps.map((s) => s.kind)).toContain('combine');
  });
});

describe('pasta in bianco: always possible, but only a meal', () => {
  const pasta = RECIPE_BOOK.find((r) => r.id === 'pasta-bianco') as (typeof RECIPE_BOOK)[number];
  const carbonara = RECIPE_BOOK.find((r) => r.id === 'carbonara') as (typeof RECIPE_BOOK)[number];
  const t = new Date(2026, 10, 30, 13);
  const lunch = (): GameState => ({ ...newState(), calendar: { ...newState().calendar, phase: 'mattina' } });

  it('it counts as the meal, but no bonus coins and half the cooking XP', () => {
    const s = lunch();
    const meal = mealDue(s.calendar);
    const plain = applyCooking(s, { recipeId: pasta.id, stepStars: [3, 3, 3, 3], uses: pasta }, meal, t);
    const real = applyCooking(s, { recipeId: carbonara.id, stepStars: [3, 3, 3, 3], uses: carbonara }, meal, t);
    if (meal) expect(plain.reward).toEqual({ xp: real.reward?.xp, coins: (real.reward?.coins ?? 0) - cookBonus(3) });
    expect(plain.state.cookXp).toBe(6);
    expect(real.state.cookXp).toBe(12);
  });

  it('counts how many times in a row she falls back on it', () => {
    let s = lunch();
    s = applyCooking(s, { recipeId: pasta.id, stepStars: [2], uses: pasta }, null, t).state;
    s = applyCooking(s, { recipeId: pasta.id, stepStars: [2], uses: pasta }, null, t).state;
    expect(s.plainStreak).toBe(2);
    s = applyCooking(s, { recipeId: carbonara.id, stepStars: [2], uses: carbonara }, null, t).state;
    expect(s.plainStreak).toBe(0);
  });
});

import type { Recipe } from './cooking';
import { minigameReward } from './quiz';
import type { GameState } from './state';
import { dayKey } from './time';

/**
 * The fridge (in the corridor) and Patentino Delivery: fresh ingredients are stock that cooking
 * uses up; groceries are paid with quiz answers, not money. Base ingredients are always there,
 * so a simple dish is always possible and the dinner quest can never get stuck.
 */
export const BASE_INGREDIENTS: readonly string[] = ['water', 'oil', 'pasta', 'salt', 'pepper'];

export type Pantry = Readonly<Record<string, number>>;

const fresh = (r: Recipe): string[] => r.ingredients.filter((i) => !BASE_INGREDIENTS.includes(i));

/** Fresh ingredients of the recipe that are not in the fridge. */
export function missingFor(recipe: Recipe, pantry: Pantry): string[] {
  return fresh(recipe).filter((i) => (pantry[i] ?? 0) <= 0);
}

/** The fridge after cooking the recipe (one of each fresh ingredient). */
export function consumeFor(recipe: Recipe, pantry: Pantry): Record<string, number> {
  const out: Record<string, number> = { ...pantry };
  for (const i of fresh(recipe)) {
    const left = (out[i] ?? 0) - 1;
    if (left > 0) out[i] = left;
    else delete out[i];
  }
  return out;
}

export interface Basket {
  /** what the recipe needs: always delivered, even with 0 right answers */
  readonly kit: readonly string[];
  /** one every 2 right answers */
  readonly extras: readonly string[];
  /** all answers right: the next locked recipe opens right away (null otherwise) */
  readonly bonusRecipe: string | null;
}

const uniq = (list: string[]) => [...new Set(list)];

/** Recipes she can cook: those of her cooking level plus the ones unlocked early. */
const isOpen = (r: Recipe, level: number, bonus: readonly string[]) => r.unlock <= level || bonus.includes(r.id);

/** The next recipe to unlock: the lowest level still closed. */
export function nextLockedRecipe(book: readonly Recipe[], level: number, bonus: readonly string[] = []): Recipe | null {
  return [...book].filter((r) => !isOpen(r, level, bonus)).sort((x, y) => x.unlock - y.unlock)[0] ?? null;
}

/**
 * The bag of an order paid with `total` quiz answers: the recipe kit always, one extra every 2
 * right answers (from the recipes she can cook); all right unlocks the next recipe.
 */
export function deliveryBasket(
  recipe: Recipe,
  correct: number,
  total: number,
  book: readonly Recipe[],
  level: number,
  rng: () => number = Math.random,
  bonus: readonly string[] = [],
): Basket {
  const pool = uniq(book.filter((r) => isOpen(r, level, bonus)).flatMap(fresh));
  const extras: string[] = [];
  for (let i = 0; i < Math.floor(correct / 2) && pool.length; i++) extras.push(pool[Math.floor(rng() * pool.length)] as string);
  const perfect = total > 0 && correct >= total;
  return { kit: fresh(recipe), extras, bonusRecipe: perfect ? (nextLockedRecipe(book, level, bonus)?.id ?? null) : null };
}

/** XP and coins only for the first deliveries of the day (the ingredients always arrive). */
export const DELIVERY_REWARDED_PER_DAY = 3;

export function applyDelivery(
  state: GameState,
  basket: Basket,
  correct: number,
  now: Date,
): { state: GameState; reward: { xp: number; coins: number } | null } {
  const pantry: Record<string, number> = { ...state.pantry };
  for (const i of [...basket.kit, ...basket.extras]) pantry[i] = (pantry[i] ?? 0) + 1;
  const day = dayKey(now);
  const today = state.deliveries?.day === day ? state.deliveries.count : 0;
  const reward = today < DELIVERY_REWARDED_PER_DAY ? minigameReward(correct) : null;
  return {
    state: {
      ...state,
      pantry,
      bonusRecipes: basket.bonusRecipe && !state.bonusRecipes.includes(basket.bonusRecipe) ? [...state.bonusRecipes, basket.bonusRecipe] : state.bonusRecipes,
      deliveries: { day, count: today + 1 },
      deliveriesTotal: state.deliveriesTotal + 1,
      xp: state.xp + (reward?.xp ?? 0),
      coins: state.coins + (reward?.coins ?? 0),
    },
    reward,
  };
}

/** The official scheda brings a big bag: whatever is missing for every unlocked recipe. */
export function schedaGroceries(book: readonly Recipe[], level: number, pantry: Pantry, bonus: readonly string[] = []): string[] {
  return uniq(book.filter((r) => isOpen(r, level, bonus)).flatMap((r) => missingFor(r, pantry)));
}

export function addToPantry(pantry: Pantry, items: readonly string[]): Record<string, number> {
  const out: Record<string, number> = { ...pantry };
  for (const i of items) out[i] = (out[i] ?? 0) + 1;
  return out;
}

export interface PantryView {
  /** in the fridge, with how many */
  readonly have: readonly { readonly id: string; readonly count: number }[];
  /** needed by the unlocked recipes and not in the fridge */
  readonly missing: readonly string[];
  /** used only by recipes still locked: to discover */
  readonly locked: readonly string[];
  /** always in the cupboard */
  readonly base: readonly string[];
}

export function pantryView(pantry: Pantry, book: readonly Recipe[], level: number, bonus: readonly string[] = []): PantryView {
  const has = (i: string) => (pantry[i] ?? 0) > 0;
  const open = uniq(book.filter((r) => isOpen(r, level, bonus)).flatMap(fresh));
  const closed = uniq(book.filter((r) => !isOpen(r, level, bonus)).flatMap(fresh)).filter((i) => !open.includes(i));
  return {
    have: Object.entries(pantry)
      .filter(([, n]) => n > 0)
      .map(([id, count]) => ({ id, count })),
    missing: open.filter((i) => !has(i)),
    locked: closed.filter((i) => !has(i)),
    base: BASE_INGREDIENTS,
  };
}

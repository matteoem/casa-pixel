import type { Recipe } from './cooking';
import { minigameReward } from './quiz';
import type { GameState } from './state';
import { dayKey } from './time';

/**
 * The fridge (in the corridor) and Patentino Delivery: fresh ingredients are stock that cooking
 * uses up; groceries are paid with quiz answers, not money. Base ingredients are always there,
 * so a simple dish is always possible and the dinner quest can never get stuck.
 */
export const BASE_INGREDIENTS: readonly string[] = ['water', 'oil', 'pasta'];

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
  /** one per right answer (+ a rare one for a perfect order) */
  readonly extras: readonly string[];
}

const uniq = (list: string[]) => [...new Set(list)];

export function deliveryBasket(recipe: Recipe, correct: number, book: readonly Recipe[], level: number, rng: () => number = Math.random): Basket {
  const pool = uniq(book.filter((r) => r.unlock <= level).flatMap(fresh));
  const extras: string[] = [];
  for (let i = 0; i < correct && pool.length; i++) extras.push(pool[Math.floor(rng() * pool.length)] as string);
  if (correct >= 5) {
    const rare = uniq(book.filter((r) => r.unlock > level).flatMap(fresh));
    const from = rare.length ? rare : pool;
    if (from.length) extras.push(from[Math.floor(rng() * from.length)] as string);
  }
  return { kit: fresh(recipe), extras };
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
      deliveries: { day, count: today + 1 },
      deliveriesTotal: state.deliveriesTotal + 1,
      xp: state.xp + (reward?.xp ?? 0),
      coins: state.coins + (reward?.coins ?? 0),
    },
    reward,
  };
}

/** The official scheda brings a big bag: whatever is missing for every unlocked recipe. */
export function schedaGroceries(book: readonly Recipe[], level: number, pantry: Pantry): string[] {
  return uniq(book.filter((r) => r.unlock <= level).flatMap((r) => missingFor(r, pantry)));
}

export function addToPantry(pantry: Pantry, items: readonly string[]): Record<string, number> {
  const out: Record<string, number> = { ...pantry };
  for (const i of items) out[i] = (out[i] ?? 0) + 1;
  return out;
}

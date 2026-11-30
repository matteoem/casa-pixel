import type { Recipe } from './cooking';
import type { GameState } from './state';
import { UNLOCKS } from './unlocks';

/** How much of every ingredient the test fridge holds (enough for a few rounds of everything). */
const STOCK = 20;
const COINS = 500;

/**
 * Testing shortcut (dev only, ?sblocca): every app open, every recipe unlocked, a full fridge,
 * money for the shop, intro and tutorial skipped. It only tops things up, never takes away.
 */
export function unlockEverything(state: GameState, book: readonly Recipe[], ingredients: readonly string[]): GameState {
  const pantry: Record<string, number> = { ...state.pantry };
  for (const id of ingredients) pantry[id] = Math.max(pantry[id] ?? 0, STOCK);
  return {
    ...state,
    introDone: true,
    tutorialDone: true,
    coins: Math.max(state.coins, COINS),
    unlocked: [...new Set([...state.unlocked, ...UNLOCKS.map((u) => u.id)])],
    bonusRecipes: [...new Set([...state.bonusRecipes, ...book.map((r) => r.id)])],
    pantry,
  };
}

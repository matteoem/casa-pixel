import { CHORE_REWARD } from './economy';
import { consumeFor } from './pantry';
import { applyChore, questStatus, type GameState } from './state';

/**
 * The cooking minigame: a recipe is a short sequence of symbolic steps (pick the ingredients,
 * cut, stir, pour, heat). Each step earns 1-3 stars, never less: the dish always comes out.
 * Stars feed a separate cooking level that unlocks new recipes in the recipe book.
 */
export type StepKind = 'pick' | 'cut' | 'stir' | 'pour' | 'heat';

export type Step =
  | { readonly kind: 'pick' }
  | { readonly kind: 'cut'; readonly ingredient: string; readonly cuts: number }
  | { readonly kind: 'stir'; readonly turns: number }
  | { readonly kind: 'pour'; readonly ingredient: string; readonly target: number }
  | { readonly kind: 'heat'; readonly seconds: number };

export interface Recipe {
  readonly id: string;
  readonly title: string;
  /** cooking level that unlocks it */
  readonly unlock: number;
  readonly ingredients: readonly string[];
  /** colour of the food in the pot and on the plate */
  readonly color: string;
  readonly steps: readonly Step[];
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

export function starsFor(accuracy: number): 1 | 2 | 3 {
  if (accuracy >= 0.85) return 3;
  if (accuracy >= 0.55) return 2;
  return 1;
}

/** Cut: distance (game px) of each cut from its dashed line; 6 px off is a miss. */
export const CUT_TOLERANCE = 6;
export function cutAccuracy(distances: readonly number[]): number {
  if (!distances.length) return 1;
  return distances.reduce((s, d) => s + (1 - Math.min(1, Math.abs(d) / CUT_TOLERANCE)), 0) / distances.length;
}

/** Stir: full marks within par time. */
export function stirAccuracy(elapsedMs: number, parMs: number): number {
  return elapsedMs <= parMs ? 1 : clamp01(parMs / elapsedMs);
}

/** Pour: how far the level stopped from the mark (0.25 of the jug off is a miss). */
export function pourAccuracy(level: number, target: number): number {
  return clamp01(1 - Math.abs(level - target) / 0.25);
}

/** Heat: share of the cooking time with the flame in the green zone. */
export function heatAccuracy(inZoneMs: number, totalMs: number): number {
  return totalMs <= 0 ? 1 : clamp01(inZoneMs / totalMs);
}

/** Pick: each wrong ingredient tapped costs a bit. */
export function pickAccuracy(wrong: number): number {
  return clamp01(1 - 0.3 * wrong);
}

export function dishStars(stepStars: readonly number[]): number {
  if (!stepStars.length) return 1;
  return Math.max(1, Math.round(stepStars.reduce((a, b) => a + b, 0) / stepStars.length));
}

/** Extra coins for a good dish, on top of the chore reward. */
export function cookBonus(stars: number): number {
  return stars >= 3 ? 3 : stars === 2 ? 1 : 0;
}

/** Cooking level n needs 12·(n-1)·n/2 stars: 12, 36, 72, 120… (a dish gives 3-15). */
export function cookXpForLevel(level: number): number {
  return (12 * (level - 1) * level) / 2;
}

export function cookLevelFor(xp: number): number {
  let level = 1;
  while (xp >= cookXpForLevel(level + 1)) level++;
  return level;
}

export function unlockedRecipes(book: readonly Recipe[], level: number): Recipe[] {
  return book.filter((r) => r.unlock <= level);
}

export interface CookingResult {
  readonly state: GameState;
  /** the chore reward (+ bonus), or null when cooking just for fun / already done today */
  readonly reward: { readonly xp: number; readonly coins: number } | null;
  readonly dish: number;
  readonly cookLevelUp: number | null;
}

export function applyCooking(
  state: GameState,
  /** `uses`: the recipe cooked for real, whose fresh ingredients leave the fridge */
  played: { readonly recipeId: string; readonly stepStars: readonly number[]; readonly uses?: Recipe },
  chore: 'cena' | 'pranzo' | null,
  now: Date,
): CookingResult {
  const dish = dishStars(played.stepStars);
  const earned = played.stepStars.reduce((a, b) => a + b, 0);
  const before = state.cookBook[played.recipeId];
  let s: GameState = {
    ...state,
    pantry: played.uses ? consumeFor(played.uses, state.pantry) : state.pantry,
    cookXp: state.cookXp + earned,
    cookBook: { ...state.cookBook, [played.recipeId]: { best: Math.max(before?.best ?? 0, dish), times: (before?.times ?? 0) + 1 } },
  };
  let reward: CookingResult['reward'] = null;
  const pending = chore && questStatus(s, now).some((q) => q.id === chore && !q.done);
  if (chore && pending) {
    const r = applyChore(s, chore, now);
    const bonus = cookBonus(dish);
    s = { ...r.state, coins: r.state.coins + bonus };
    reward = { xp: CHORE_REWARD.xp, coins: CHORE_REWARD.coins + bonus };
  }
  const oldLevel = cookLevelFor(state.cookXp);
  const newLevel = cookLevelFor(s.cookXp);
  return { state: s, reward, dish, cookLevelUp: newLevel > oldLevel ? newLevel : null };
}

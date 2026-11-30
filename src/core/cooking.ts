import { CHORE_REWARD } from './economy';
import { BASE_INGREDIENTS, consumeFor } from './pantry';
import { eatMeal, mealDue, type Meal } from './calendar';
import type { GameState } from './state';

/**
 * The cooking minigame: a recipe is a short sequence of symbolic steps (pick the ingredients,
 * cut, stir, pour, heat). Each step earns 1-3 stars, never less: the dish always comes out.
 * Stars feed a separate cooking level that unlocks new recipes in the recipe book.
 */
/**
 * Every step can also say what the dish looks like once it is done (`stage`): the first stage is
 * the moment it lands on the plate, later ones change the picture (pizza with sauce, baked…).
 * 'dish' = the finished dish sprite, 'ui:<name>' = a ui sprite, anything else = stages/<name>.
 * `optional`: played only if its ingredient is in the fridge (and not on the shopping list).
 */
export type Step = StepBody & { readonly stage?: string; readonly optional?: boolean };

type StepBody =
  | { readonly kind: 'pick' }
  | { readonly kind: 'cut'; readonly ingredient: string; readonly cuts: number }
  | { readonly kind: 'stir'; readonly turns: number }
  | { readonly kind: 'pour'; readonly ingredient: string; readonly target: number }
  | { readonly kind: 'heat'; readonly seconds: number }
  /** rosola a punto: it browns stage by stage, take it off when golden (late = burnt) */
  | { readonly kind: 'brown'; readonly ingredient: string; readonly label: string; readonly bake?: boolean }
  /** manteca fuori dal fuoco: the pan cools down, add when it is in the right zone */
  | { readonly kind: 'cream' }
  /** sbatti: fast circles until creamy */
  | { readonly kind: 'whisk'; readonly turns: number; readonly label?: string }
  /** grattugia: strokes back and forth, the little mountain grows */
  | { readonly kind: 'grate'; readonly ingredient: string; readonly strokes: number }
  /** rompi le uova: tap when the egg is over the rim */
  | { readonly kind: 'crack'; readonly eggs: number }
  /** stendi: drag from the centre to the edge until the disc is covered */
  | { readonly kind: 'roll' }
  /** guarnisci: drop the toppings evenly on the four quarters */
  | { readonly kind: 'garnish'; readonly ingredients: readonly string[]; readonly pieces: number }
  /** scola: hold to tilt, let go when the water is out (before the pasta falls) */
  | { readonly kind: 'drain'; readonly ingredient?: string }
  /** forma: tap to the beat to shape meatballs / burgers */
  | { readonly kind: 'shape'; readonly count: number; readonly label: string }
  /** condisci: the right number of shakes */
  | { readonly kind: 'season'; readonly ingredient: string; readonly taps: number }
  /** unisci e mescola: what is waiting on the counter goes into the pan, stir until it is one */
  | { readonly kind: 'combine'; readonly label: string; readonly turns: number };

export type StepKind = Step['kind'];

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

/** Inside [lo, hi] full marks, fading to 0 at `margin` outside (browning, creaming, draining). */
export function zoneAccuracy(value: number, lo: number, hi: number, margin = 0.15): number {
  const dist = value < lo ? lo - value : value > hi ? value - hi : 0;
  return clamp01(1 - dist / margin);
}

/** Taps on a beat: each offset (seconds) from its perfect moment; `tolerance` off is a miss. */
export function timingAccuracy(offsets: readonly number[], tolerance = 0.4): number {
  if (!offsets.length) return 1;
  return offsets.reduce((s, o) => s + clamp01(1 - Math.abs(o) / tolerance), 0) / offsets.length;
}

/** Toppings per quarter of the plate: an even spread is best. */
export function garnishAccuracy(perQuarter: readonly number[]): number {
  const total = perQuarter.reduce((a, b) => a + b, 0);
  if (!total) return 0;
  const ideal = total / perQuarter.length;
  return clamp01(1 - perQuarter.reduce((d, c) => d + Math.abs(c - ideal), 0) / total);
}

export function seasonAccuracy(taps: number, target: number): number {
  return clamp01(1 - Math.abs(taps - target) / Math.max(1, target));
}

/** Share of the dough disc covered while rolling. */
export function rollAccuracy(coverage: number): number {
  return coverage >= 0.9 ? 1 : clamp01((coverage - 0.4) / 0.4);
}

export type Medal = 'oro' | 'argento' | 'bronzo';

export function medalFor(stepStars: readonly number[]): Medal {
  const avg = stepStars.length ? stepStars.reduce((a, b) => a + b, 0) / stepStars.length : 1;
  return avg >= 2.7 ? 'oro' : avg >= 2 ? 'argento' : 'bronzo';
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

/**
 * The steps actually played: once a recipe has come out well (2+ stars), she knows what goes in
 * it, so picking the ingredients off the shelf is skipped.
 */
export function stepsToPlay(
  recipe: Recipe,
  record: { readonly best: number; readonly times?: number } | undefined,
  pantry: Readonly<Record<string, number>> = {},
): readonly Step[] {
  return recipe.steps.filter((s) => {
    if (s.kind === 'pick') return !(record && record.best >= 2);
    if (s.optional && 'ingredient' in s && s.ingredient) return (pantry[s.ingredient] ?? 0) > 0;
    return true;
  });
}

/** The sprite (group, name) of a plating stage: see `Step.stage`. */
export function stageSprite(recipeId: string, stage: string): ['dishes' | 'ui' | 'stages', string] {
  if (stage === 'dish') return ['dishes', recipeId];
  if (stage.startsWith('ui:')) return ['ui', stage.slice(3)];
  return ['stages', stage];
}

export function unlockedRecipes(book: readonly Recipe[], level: number, bonus: readonly string[] = []): Recipe[] {
  return book.filter((r) => r.unlock <= level || bonus.includes(r.id));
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
  /** the meal she is cooking: rewarded (and the day moves on) only if it is the phase's meal */
  meal: Meal | null,
  _now: Date,
): CookingResult {
  const dish = dishStars(played.stepStars);
  // a dish made only with the cupboard basics (pasta in bianco): always possible, so the meal
  // never gets stuck, but it is just a meal: half the cooking XP and no bonus coins
  const staple = played.uses ? played.uses.ingredients.every((i) => BASE_INGREDIENTS.includes(i)) : false;
  const stars = played.stepStars.reduce((a, b) => a + b, 0);
  const earned = staple ? Math.floor(stars / 2) : stars;
  const before = state.cookBook[played.recipeId];
  let s: GameState = {
    ...state,
    pantry: played.uses ? consumeFor(played.uses, state.pantry) : state.pantry,
    cookXp: state.cookXp + earned,
    plainStreak: played.uses ? (staple ? (state.plainStreak ?? 0) + 1 : 0) : (state.plainStreak ?? 0),
    cookBook: { ...state.cookBook, [played.recipeId]: { best: Math.max(before?.best ?? 0, dish), times: (before?.times ?? 0) + 1 } },
  };
  let reward: CookingResult['reward'] = null;
  if (meal && mealDue(s.calendar) === meal) {
    const bonus = staple ? 0 : cookBonus(dish);
    reward = { xp: CHORE_REWARD.xp, coins: CHORE_REWARD.coins + bonus };
    s = eatMeal({ ...s, xp: s.xp + reward.xp, coins: s.coins + reward.coins }, meal);
  }
  const oldLevel = cookLevelFor(state.cookXp);
  const newLevel = cookLevelFor(s.cookXp);
  return { state: s, reward, dish, cookLevelUp: newLevel > oldLevel ? newLevel : null };
}

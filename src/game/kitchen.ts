import type { Recipe } from '../core/cooking';
import { DEV_TOOLS } from '../devTools';

/**
 * Starts the cooking minigame and resolves with the stars of each step (null if she left).
 * The house scene registers how to do it (pause itself, run the kitchen, resume).
 */
type Launcher = (recipe: Recipe) => Promise<number[] | null>;
let launcher: Launcher | null = null;

export function setKitchenLauncher(l: Launcher): void {
  launcher = l;
}

/** ?stelle=N (development only): the stove skips the minigame, N stars on every step (the test pilot). */
function fakeStars(): number | null {
  if (!DEV_TOOLS) return null;
  const n = Number(new URLSearchParams(location.search).get('stelle'));
  return n >= 1 && n <= 3 ? n : null;
}

export function cook(recipe: Recipe): Promise<number[] | null> {
  const fake = fakeStars();
  if (fake) return Promise.resolve(recipe.steps.map(() => fake));
  return launcher ? launcher(recipe) : Promise.resolve(null);
}

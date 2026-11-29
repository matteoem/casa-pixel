import type { Recipe } from '../core/cooking';

/**
 * Starts the cooking minigame and resolves with the stars of each step (null if she left).
 * The house scene registers how to do it (pause itself, run the kitchen, resume).
 */
type Launcher = (recipe: Recipe) => Promise<number[] | null>;
let launcher: Launcher | null = null;

export function setKitchenLauncher(l: Launcher): void {
  launcher = l;
}

export function cook(recipe: Recipe): Promise<number[] | null> {
  return launcher ? launcher(recipe) : Promise.resolve(null);
}

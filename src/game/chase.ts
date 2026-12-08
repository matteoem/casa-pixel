import type { Field, Insect } from '../content/insects';

/** How a chase ("Segui il volo", core/insectChase.ts) ended. */
export interface ChaseResult {
  /** null: she left it (B) */
  readonly outcome: 'preso' | 'volato' | null;
  readonly taken: number;
  readonly missed: number;
  readonly hearts: number;
  /** ms from the first note to the end */
  readonly ms: number;
}

export interface ChaseRequest {
  readonly insect: Insect;
  /** the shore it sits on (world/lake.ts INSECT_SPOTS[k], or world/meadow.ts TINY_SPOTS[k] in the Prato Alto): its background */
  readonly shore: number;
  /** where: the lake (default) or the Prato Alto */
  readonly field?: Field;
  readonly seed: number;
  /** the test bench (?retino): at the end the numbers, A plays it again, B leaves */
  readonly bench?: boolean;
}

/**
 * Starts the insect minigame and resolves with how it went. The house scene registers how to do
 * it (pause itself, run the chase, resume), as for the kitchen.
 */
type Launcher = (r: ChaseRequest) => Promise<ChaseResult>;
let launcher: Launcher | null = null;

export function setChaseLauncher(l: Launcher): void {
  launcher = l;
}

export function chase(r: ChaseRequest): Promise<ChaseResult> {
  return launcher ? launcher(r) : Promise.resolve({ outcome: null, taken: 0, missed: 0, hearts: 0, ms: 0 });
}

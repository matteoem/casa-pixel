import type { FishKind } from '../core/books';

/** How a "Tira e molla" (core/tug.ts) ended: landed, the line snapped, or she let it go (B). */
export interface TugResult {
  readonly outcome: 'landed' | 'snapped' | null;
  /** ms from the bite to the end */
  readonly ms: number;
  /** pulls it made */
  readonly pulls: number;
  /** the highest tension of the line (0-1) */
  readonly peak: number;
}

export interface TugRequest {
  readonly kind: FishKind;
  readonly seed: number;
  /** the kinder fight, after two broken lines in a row (core/deep.ts kinderTug) */
  readonly easy?: boolean;
  /** the test bench (?tiraemolla): at the end the numbers, A plays it again, B leaves */
  readonly bench?: boolean;
}

/**
 * Starts the deep-water minigame and resolves with how it went. The house scene registers how to
 * do it (pause itself, run the fight, resume), as for the insects' chase.
 */
type Launcher = (r: TugRequest) => Promise<TugResult>;
let launcher: Launcher | null = null;

export function setTugLauncher(l: Launcher): void {
  launcher = l;
}

export function tug(r: TugRequest): Promise<TugResult> {
  return launcher ? launcher(r) : Promise.resolve({ outcome: null, ms: 0, pulls: 0, peak: 0 });
}

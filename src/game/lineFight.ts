import { content, line } from '../content/bundle';
import type { FishKind } from '../core/books';
import type { TutorialBeat } from '../core/lineTutorial';

/** How a "Giro di lenza" (core/lineLoop.ts) ended: landed, escaped (hearts at zero), or she let it go (B). */
export interface LineResult {
  readonly outcome: 'landed' | 'escaped' | null;
  /** ms from the bite to the end */
  readonly ms: number;
  readonly loops: number;
  /** times the line broke (the fish, a whirlpool or a wave) */
  readonly snaps: number;
  readonly dashes: number;
  readonly dives: number;
  readonly hazards: number;
}

export interface LineRequest {
  readonly kind: FishKind;
  readonly seed: number;
  /** a heart more, after two fish escaped in a row (core/deep.ts extraHeart) */
  readonly extraHeart?: boolean;
  /** the test bench (?lenza): at the end the numbers, A plays it again, B leaves */
  readonly bench?: boolean;
  /** the first deep cast: he explains it as it happens, and the fish cannot escape (core/lineTutorial.ts) */
  readonly tutorial?: boolean;
}

/**
 * What he says at each stop of the first fight (his lines are sealed: `lenza.lezione.<stop>`;
 * these are the neutral drafts). `hearts` follows `whirl`, with the hearts in the light.
 */
const LESSON: Record<TutorialBeat | 'hearts', readonly string[]> = {
  start: [
    'Eccolo, è sotto la barca! È un pesce raro: molto più forte di quelli del lago.',
    'Per stancarlo, disegnagli un cerchio intorno col dito. Anche storto va bene: basta che lui resti dentro.',
  ],
  loop: ['Brava! Hai visto? Ogni giro riempie questa barra.', 'Quando è piena il pesce è stanco, ed è tuo. Se smetti di girare, piano piano cala.'],
  tell: ['Attenta: si è fermato e agita la coda. Sta per scattare!', 'Togli la lenza dalla sua strada: se la tocca, la spezza.'],
  whirl: ['Vedi quel cerchio arancione? È un vortice che sta per aprirsi.', 'Quando si apre, se la lenza ci passa sopra si spezza.'],
  hearts: [
    'Ogni lenza spezzata ti costa un cuore: questi sono i tuoi. Se finiscono, il pesce scappa.',
    'Alcuni pesci hanno i loro attacchi, i leggendari più di tutti. Guardali bene e non avere fretta.',
  ],
  dive: ['Si è tuffato! Quando vedi le bolle sta andando sotto: aspetta che riemerga.', 'Mentre è sotto, la barra non cala.'],
};

export function lessonLines(stop: TutorialBeat | 'hearts'): { lines: string[]; portrait: string | undefined } {
  return { lines: line(`lenza.lezione.${stop}`, LESSON[stop]), portrait: content().portraits?.['lui-normale'] };
}

/**
 * Starts the deep-water minigame and resolves with how it went. The house scene registers how to
 * do it (pause itself, run the fight, resume), as for the insects' chase; the checks can register
 * a fake one.
 */
type Launcher = (r: LineRequest) => Promise<LineResult>;
let launcher: Launcher | null = null;

export function setLineLauncher(l: Launcher): void {
  launcher = l;
}

export function lineFight(r: LineRequest): Promise<LineResult> {
  return launcher ? launcher(r) : Promise.resolve({ outcome: null, ms: 0, loops: 0, snaps: 0, dashes: 0, dives: 0, hazards: 0 });
}

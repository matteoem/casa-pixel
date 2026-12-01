import type { GameState } from './state';
import { meets, TIERS } from './gating';

/**
 * Things are not all there from the start: each feature opens when it makes sense, like in many
 * games. The thresholds are data, easy to tune. Once unlocked, a feature stays.
 */
export interface Unlock {
  readonly id: string;
  /** shown in the "new app!" notice */
  readonly label: string;
  readonly when: (s: GameState) => boolean;
}

const cooked = (s: GameState) => Object.values(s.cookBook).some((r) => r.times > 0);

const shelf = (i: number) => (s: GameState) => meets(s, TIERS[i] ?? null);

export const UNLOCKS: readonly Unlock[] = [
  // new things in the shop, as she levels up and does quizzes (core/gating.ts). The first four
  // went with the old, too short curve: kept (ids are for ever) but they never fire again
  { id: 'negozio-2', label: 'nuovi oggetti nel Negozio', when: () => false },
  { id: 'negozio-3', label: 'nuovi oggetti nel Negozio', when: () => false },
  { id: 'negozio-4', label: 'nuovi oggetti nel Negozio', when: () => false },
  { id: 'negozio-5', label: 'nuovi oggetti nel Negozio', when: () => false },
  { id: 'scaffale-1', label: 'nuovi oggetti nel Negozio', when: shelf(0) },
  { id: 'scaffale-2', label: 'nuovi oggetti nel Negozio', when: shelf(1) },
  { id: 'scaffale-3', label: 'nuovi oggetti nel Negozio', when: shelf(2) },
  { id: 'scaffale-4', label: 'nuovi oggetti nel Negozio', when: shelf(3) },
  { id: 'ricettario', label: 'Ricettario', when: cooked },
  { id: 'delivery', label: 'Patentino Delivery', when: cooked },
  { id: 'allenamento', label: 'Allenamento', when: (s) => s.deliveriesTotal >= 1 },
  { id: 'statistiche', label: 'Statistiche', when: (s) => s.deliveriesTotal >= 1 },
  { id: 'scheda-gioco', label: 'Scheda d\'esame sulla poltrona', when: (s) => s.deliveriesTotal >= 3 },
  { id: 'negozio', label: 'Negozio', when: (s) => s.coins >= 30 || s.owned.length > 0 },
  { id: 'bestiario', label: 'Bestiario', when: (s) => Object.keys(s.bestiary.fish).length > 0 },
  { id: 'arreda', label: 'Arreda', when: (s) => s.coins >= 30 || s.owned.length > 0 || s.parcels.length > 0 },
];

export function isUnlocked(state: GameState, id: string): boolean {
  return state.unlocked.includes(id);
}

/** Adds what became available; `newly` lists it (to announce it once). */
export function checkUnlocks(state: GameState): { state: GameState; newly: string[] } {
  const newly = UNLOCKS.filter((u) => !state.unlocked.includes(u.id) && u.when(state)).map((u) => u.id);
  if (!newly.length) return { state, newly };
  return { state: { ...state, unlocked: [...state.unlocked, ...newly] }, newly };
}

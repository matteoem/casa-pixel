import type { GameState } from './state';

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

export const UNLOCKS: readonly Unlock[] = [
  { id: 'ricettario', label: 'Ricettario', when: cooked },
  { id: 'delivery', label: 'Patentino Delivery', when: cooked },
  { id: 'allenamento', label: 'Allenamento', when: (s) => s.deliveriesTotal >= 1 },
  { id: 'statistiche', label: 'Statistiche', when: (s) => s.deliveriesTotal >= 1 },
  { id: 'scheda-gioco', label: 'Scheda d\'esame sulla poltrona', when: (s) => s.deliveriesTotal >= 3 },
  { id: 'negozio', label: 'Negozio', when: (s) => s.coins >= 30 || s.owned.length > 0 },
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

/**
 * The Drop (decided 10/12, reference/docs/lago-ricette.md "La Goccia"): the last drop of the red
 * liquid, sealed in the jar of the museum's jar ant. Once the queen is back the jar ant asks the
 * girl to carry it far from the visitors; the colony, which has never known it, makes the scarlet
 * fury a goddess to keep it shut. On its altar the story of the ants is complete: the trophy, and
 * the queen's gift in the Zaino (a placeholder for the final dish). The jar ant goes ahead with it
 * and keeps it in the queen's hall.
 */
import type { GameState } from './state';

/** The jar ant hands it over (stage 5, still in the museum). Null otherwise. */
export function takeDrop(s: GameState): GameState | null {
  if (s.colony.stage < 5 || s.colony.drop !== 'museo') return null;
  return { ...s, colony: { ...s.colony, drop: 'portata' } };
}

/** Set on its altar in the queen's hall. Null when she is not carrying it. */
export function placeDrop(s: GameState): GameState | null {
  if (s.colony.drop !== 'portata') return null;
  return { ...s, colony: { ...s.colony, drop: 'altare' } };
}

/** The ants' story is over: the colony rebuilt and the Drop on its altar. */
export function antsComplete(s: GameState): boolean {
  return s.colony.stage >= 5 && s.colony.drop === 'altare';
}

/** Where the jar ant stands: in the museum's entrance, then with the jar in the queen's hall. */
export function jarAntRoom(s: GameState): 'museo' | 'coloniaRegina' {
  return s.colony.drop === 'museo' ? 'museo' : 'coloniaRegina';
}

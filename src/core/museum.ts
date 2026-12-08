/**
 * The ants' museum (content/museum.ts: the halls). What she catches goes into the collection at
 * once (the Bestiario), but in the museum it waits to be inaugurated: at the entrance the guide
 * ant tells her what is new since the last visit, and from then on it is shown.
 */
import { ALL_FISH } from '../content/fish';
import { ALL_INSECTS } from '../content/insects';
import type { GameState } from './state';

/** Caught and not yet presented by the ants: fish and insects, in collection order. */
export function museumNews(s: GameState): { fish: string[]; insects: string[] } {
  const shown = new Set(s.museum.shown);
  const b = s.bestiary;
  return {
    fish: ALL_FISH.filter((f) => (b.fish[f.id] ?? 0) > 0 && !shown.has(f.id)).map((f) => f.id),
    insects: ALL_INSECTS.filter((i) => (b.insects[i.id] ?? 0) > 0 && !shown.has(i.id)).map((i) => i.id),
  };
}

/** The ants presented everything new: it is all on show. */
export function inaugurate(s: GameState): GameState {
  const n = museumNews(s);
  if (!n.fish.length && !n.insects.length) return s;
  return { ...s, museum: { ...s.museum, shown: [...s.museum.shown, ...n.fish, ...n.insects] } };
}

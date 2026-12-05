/**
 * The magic of the ants. Every insect caught leaves a pinch of magic dust; three pinches sprinkled
 * on a dish make it magic: three portions (four if the dish came out perfect). A portion eaten in
 * front of the crack in the kitchen makes her tiny enough to walk into the ants' museum. The very
 * first time she has a pinch, an ant gives her a portion, so she can see the museum before
 * cooking one. The Zaino on the phone shows what she carries.
 */
import type { GameState } from './state';

/** pinches of dust a magic dish needs */
export const MAGIC_COST = 3;
/** portions a magic dish gives, and with three stars */
const PORTIONS = 3;
const PORTIONS_PERFECT = 4;

export function canSprinkle(s: GameState): boolean {
  return s.magic.dust >= MAGIC_COST;
}

/** The dust sprinkled on a dish of `dish` stars: its portions. Null without enough dust. */
export function sprinkle(s: GameState, dish: number): { state: GameState; portions: number } | null {
  if (!canSprinkle(s)) return null;
  const portions = dish >= 3 ? PORTIONS_PERFECT : PORTIONS;
  return { state: { ...s, magic: { ...s.magic, dust: s.magic.dust - MAGIC_COST, portions: s.magic.portions + portions } }, portions };
}

/** One portion eaten (a trip to the museum). Null when she has none. */
export function eatPortion(s: GameState): GameState | null {
  if (s.magic.portions <= 0) return null;
  return { ...s, magic: { ...s.magic, portions: s.magic.portions - 1 } };
}

/** The ant's gift: one portion, once, as soon as she has a pinch of dust. Null otherwise. */
export function antGift(s: GameState): GameState | null {
  if (s.magic.gifted || s.magic.dust <= 0) return null;
  return { ...s, magic: { ...s.magic, portions: s.magic.portions + 1, gifted: true } };
}

/** What can be in the Zaino: these ids are its order (names and words in content/items.ts). */
export type ItemId = 'porzione' | 'polvere' | 'biglietto' | 'retino' | 'jolly';

/** What she carries, in a fixed order, without the ones she has none of. */
export function backpack(s: GameState, jokers: number): { id: ItemId; count: number }[] {
  const all: { id: ItemId; count: number }[] = [
    { id: 'porzione', count: s.magic.portions },
    { id: 'polvere', count: s.magic.dust },
    { id: 'biglietto', count: s.fishTickets },
    { id: 'retino', count: s.netTickets },
    { id: 'jolly', count: jokers },
  ];
  return all.filter((i) => i.count > 0);
}

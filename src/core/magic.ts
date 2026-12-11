/**
 * The magic of the ants. Every insect caught leaves a pinch of magic dust; MAGIC_COST pinches sprinkled
 * on a dish make it magic: one portion, whatever the stars (one dish, one shrinking: decided on
 * 8/12, so the dust and the cooking stay worth something). A portion eaten in
 * front of the crack in the kitchen makes her tiny enough to walk into the ants' museum. The very
 * first time she has a pinch, an ant gives her a portion, so she can see the museum before
 * cooking one. The Zaino on the phone shows what she carries.
 */
import { BOAT_STAGES, type BoatPart } from './boat';
import { MATERIALS, type Material } from './colony';
import type { GameState } from './state';

/** pinches of dust a magic dish needs (4 since 10/12: at 3 the dust piled up, see reference/docs/bilancio-colonia.md) */
export const MAGIC_COST = 4;

export function canSprinkle(s: GameState): boolean {
  return s.magic.dust >= MAGIC_COST;
}

/** The dust sprinkled on a dish: one portion more. Null without enough dust. */
export function sprinkle(s: GameState): GameState | null {
  if (!canSprinkle(s)) return null;
  return { ...s, magic: { ...s.magic, dust: s.magic.dust - MAGIC_COST, portions: s.magic.portions + 1 } };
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
export type ItemId = 'porzione' | 'polvere' | Material | BoatPart | 'goccia' | 'dono' | 'biglietto' | 'retino' | 'jolly';

/** What she carries, in a fixed order, without the ones she has none of. */
export function backpack(s: GameState, jokers: number): { id: ItemId; count: number }[] {
  const all: { id: ItemId; count: number }[] = [
    { id: 'porzione', count: s.magic.portions },
    { id: 'polvere', count: s.magic.dust },
    // the materials of the Prato Alto, for the colony (core/colony.ts)
    ...MATERIALS.map((m) => ({ id: m, count: s.colony.mats[m] ?? 0 })),
    // the parts of the boat found and not fitted yet (core/boat.ts), so she remembers she has them
    ...BOAT_STAGES.flatMap((st) => st.parts).map((p) => ({ id: p, count: s.boat.parts.includes(p) ? 1 : 0 })),
    // the Drop while she carries it to the queen, then the queen's gift (core/drop.ts)
    { id: 'goccia', count: s.colony.drop === 'portata' ? 1 : 0 },
    { id: 'dono', count: s.colony.drop === 'altare' ? 1 : 0 },
    { id: 'biglietto', count: s.fishTickets },
    { id: 'retino', count: s.netTickets },
    { id: 'jolly', count: jokers },
  ];
  return all.filter((i) => i.count > 0);
}

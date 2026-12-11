/**
 * The portal for the colony (decided 10/12; moved 11/12 from the phone's shop to the queen's, so
 * from stage 5: the shortcut back once the colony is rebuilt). Once only, dear: coins and
 * materials (reference/docs/bilancio-colonia.md). Into the backpack like her other pieces; she
 * puts it down with Arreda, only in the house (core/home.ts placementProblem). Every trip costs a
 * pinch of dust, there and back; the first one raises its twin on the Island, by the pier. It
 * does not shrink her: the Prato Alto still wants a magic portion at the stump.
 */
import { ROOMS } from '../world/rooms';
import { receivePiece, registerPiece } from './catalog';
import type { Material } from './colony';
import { homeOf } from './home';
import type { GameState } from './state';

export const COLONY_PORTAL = { id: 'portaleColonia', sprite: 'gen:colonyPortal' as const, name: 'Portale per la colonia', price: 400, mats: { seed: 2, twig: 2, resin: 2, dew: 2 } as Readonly<Partial<Record<Material, number>>> };
export const PORTAL_TRIP_DUST = 1;

registerPiece(COLONY_PORTAL.sprite, COLONY_PORTAL.name, { w: 2, interact: 'portaleColonia', light: { r: 30, cx: 16, cy: 20 } });

/** Does she have it already (placed, in the backpack, or still in its parcel)? */
function owned(s: GameState): boolean {
  const home = homeOf(s.home, ROOMS);
  return [...home.placed, ...home.backpack, ...s.parcels].some((p) => p.sprite === COLONY_PORTAL.sprite);
}

/** In the queen's shop: from stage 5, until she has it. */
export function portalForSale(s: GameState): boolean {
  return s.colony.stage >= 5 && !owned(s);
}

/** Bought: coins and materials paid, the portal in the backpack. Null when it cannot be. */
export function buyColonyPortal(s: GameState): GameState | null {
  if (!portalForSale(s) || s.coins < COLONY_PORTAL.price) return null;
  const mats: Record<string, number> = { ...s.colony.mats };
  for (const [m, n] of Object.entries(COLONY_PORTAL.mats)) {
    if ((mats[m] ?? 0) < n!) return null;
    mats[m] = mats[m]! - n!;
    if (!mats[m]) delete mats[m];
  }
  return receivePiece({ ...s, coins: s.coins - COLONY_PORTAL.price, colony: { ...s.colony, mats } }, { uid: 'colonia:portale', sprite: COLONY_PORTAL.sprite });
}

/** A trip through it (either way): a pinch of dust; the first one raises the twin. Null without dust. */
export function portalTrip(s: GameState): { state: GameState; firstTime: boolean } | null {
  if (s.magic.dust < PORTAL_TRIP_DUST) return null;
  return { state: { ...s, magic: { ...s.magic, dust: s.magic.dust - PORTAL_TRIP_DUST }, colony: { ...s.colony, twin: true } }, firstTime: !s.colony.twin };
}

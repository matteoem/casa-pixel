/**
 * The queen's shop (decided 10/12): once she is back (stage 5), two pieces a week (Monday to
 * Sunday) out of the eight of content/queenShop.ts, among those not bought yet; each bought
 * once ever, paid in coins, materials and dust. The free pick won at the "Elegante" tier takes one
 * of the week's pieces for nothing.
 */
import { QUEEN_WARES, type QueenWare } from '../content/queenShop';
import { receivePiece, registerPiece } from './catalog';
import type { GameState } from './state';
import { dayKey, dayNumber } from './time';

export const QUEEN_OFFER = 2;

for (const w of QUEEN_WARES) registerPiece(w.sprite, w.name, w.template);

/** The week a moment belongs to (Monday = 0 of the week): its number, for the offer's draw. */
function weekNumber(now: Date): number {
  // day 0 (1/1/1970) was a Thursday: +3 makes the weeks start on Monday
  return Math.floor((dayNumber(dayKey(now)) + 3) / 7);
}

/** The pieces bought this week (the shop remembers the week of the last purchase). */
function boughtThisWeek(s: GameState, now: Date): readonly string[] {
  return s.colony.shop.week === String(weekNumber(now)) ? s.colony.shop.thisWeek : [];
}

/**
 * What she sells this week (nothing before stage 5, nothing once all is bought): two pieces drawn
 * among those not bought before this week, the same all week; a piece bought is gone until Monday.
 */
export function queenOffer(s: GameState, now: Date): QueenWare[] {
  if (s.colony.stage < 5) return [];
  const week = boughtThisWeek(s, now);
  const before = s.colony.shop.bought.filter((id) => !week.includes(id));
  const w = weekNumber(now);
  // a fixed shuffle per week (by the index in the catalog, so it doesn't move when one is bought)
  const rank = (i: number) => {
    const k = Math.sin((w + 1) * 12.9898 + i * 78.233) * 43758.5453;
    return k - Math.floor(k);
  };
  return QUEEN_WARES.map((ware, i) => ({ ware, k: rank(i) }))
    .filter((x) => !before.includes(x.ware.id))
    .sort((a, b) => a.k - b.k)
    .slice(0, QUEEN_OFFER)
    .map((x) => x.ware)
    .filter((ware) => !week.includes(ware.id));
}

/** One of the week's pieces bought (or taken with the free pick): paid, in the backpack. Null when it cannot be. */
export function buyFromQueen(s: GameState, id: string, now: Date, free = false): GameState | null {
  const w = queenOffer(s, now).find((x) => x.id === id);
  if (!w) return null;
  if (free && !s.colony.freePick) return null;
  let next: GameState = s;
  if (free) next = { ...s, colony: { ...s.colony, freePick: false } };
  else {
    if (s.coins < w.coins || s.magic.dust < w.dust) return null;
    const mats: Record<string, number> = { ...s.colony.mats };
    for (const [m, n] of Object.entries(w.mats)) {
      if ((mats[m] ?? 0) < n!) return null;
      mats[m] = mats[m]! - n!;
      if (!mats[m]) delete mats[m];
    }
    next = { ...s, coins: s.coins - w.coins, magic: { ...s.magic, dust: s.magic.dust - w.dust }, colony: { ...s.colony, mats } };
  }
  const shop = { week: String(weekNumber(now)), bought: [...next.colony.shop.bought, id], thisWeek: [...boughtThisWeek(s, now), id] };
  next = { ...next, colony: { ...next.colony, shop } };
  return receivePiece(next, { uid: `regina:${id}`, sprite: w.sprite });
}

/**
 * The queen's decoration contest (decided 10/12): once she is back (stage 5), the girl builds the
 * nine pieces of content/crafting.ts and arranges them in the guest room (coloniaOspiti) with
 * Arreda. The queen judges the room at most once a real day, only in words; the score behind is
 * hidden. Each tier reached for the first time gives its prize once; a worse room never takes a
 * tier away. Numbers from reference/docs/bilancio-colonia.md.
 */
import { CRAFTS, QUEEN_THRONE } from '../content/crafting';
import { ROOMS } from '../world/rooms';
import type { Material } from './colony';
import { receivePiece, registerPiece } from './catalog';
import { homeOf } from './home';
import type { GameState } from './state';
import { dayKey } from './time';

/** each house thing standing in the guest room: it crowds the queen's guests */
const CLUTTER = 4;
/** two pieces of the same theme, and the whole theme */
const PAIR_BONUS = 3;
const SET_BONUS = 8;

/**
 * Thresholds on the hidden score (all nine pieces: about 74). Two pieces make it "Carina", one
 * whole theme "Elegante", most of the pieces "Regale", all nine "Degna di una regina".
 * shortcut: the score looks at what stands there, not at where; a bonus for the arrangement can
 * come once she has played it.
 */
export const TIERS = [
  { name: 'Carina', min: 8 },
  { name: 'Elegante', min: 22 },
  { name: 'Regale', min: 45 },
  { name: 'Degna di una regina', min: 70 },
] as const;

/** coins of the first and third tier (the second gives a free pick of her shop, the last the throne) */
const TIER_COINS: Readonly<Record<number, number>> = { 1: 50, 3: 150 };

const matsOf = (mats: Readonly<Partial<Record<Material, number>>>) => Object.values(mats).reduce((a, b) => a + (b ?? 0), 0);

/** One of the nine built: materials and dust paid, the piece in the backpack. Once each, from stage 5. */
export function craft(s: GameState, id: string): GameState | null {
  const c = CRAFTS.find((x) => x.id === id);
  if (!c || s.colony.stage < 5 || s.colony.crafted.includes(id) || s.magic.dust < c.dust) return null;
  const mats: Record<string, number> = { ...s.colony.mats };
  for (const [m, n] of Object.entries(c.mats)) {
    if ((mats[m] ?? 0) < n!) return null;
    mats[m] = mats[m]! - n!;
    if (!mats[m]) delete mats[m];
  }
  return receivePiece({ ...s, magic: { ...s.magic, dust: s.magic.dust - c.dust }, colony: { ...s.colony, mats, crafted: [...s.colony.crafted, id] } }, { uid: `craft:${id}`, sprite: c.sprite });
}

// the nine pieces and the throne behave like furniture once placed (the drawings come later)
for (const c of CRAFTS) registerPiece(c.sprite, c.name, { w: c.w, interact: `mobileColonia:${c.id}` });
registerPiece(QUEEN_THRONE.sprite, QUEEN_THRONE.name, { w: 2, interact: 'tronoRegina' });

/** The hidden score of the guest room as it stands. */
export function guestRoomScore(s: GameState): number {
  const here = homeOf(s.home, ROOMS).placed.filter((p) => p.room === 'coloniaOspiti');
  const pieces = CRAFTS.filter((c) => here.some((p) => p.uid === `craft:${c.id}`));
  const clutter = here.filter((p) => !p.uid.startsWith('craft:')).length;
  let score = pieces.reduce((a, c) => a + matsOf(c.mats), 0) - clutter * CLUTTER;
  for (const theme of new Set(pieces.map((c) => c.theme))) {
    const n = pieces.filter((c) => c.theme === theme).length;
    score += n >= 3 ? SET_BONUS : n === 2 ? PAIR_BONUS : 0;
  }
  return Math.max(0, score);
}

/** The tier (0 = none yet, 1-4) a score reaches. */
export function tierOf(score: number): number {
  return TIERS.filter((t) => score >= t.min).length;
}

/** The top tier reached: the contest is over (decided 11/12), she judges no more. */
export function contestOver(s: GameState): boolean {
  return s.colony.tier >= TIERS.length;
}

/**
 * The queen judges the room (once a real day, from stage 5): the tier of the room today, and
 * whether it is a new best (its prize given now, once). Null when she already judged today.
 */
export function judge(s: GameState, now: Date): { state: GameState; tier: number; newTier: boolean } | null {
  const today = dayKey(now);
  if (s.colony.stage < 5 || s.colony.judged === today || contestOver(s)) return null;
  const tier = tierOf(guestRoomScore(s));
  let next: GameState = { ...s, colony: { ...s.colony, judged: today } };
  for (let t = s.colony.tier + 1; t <= tier; t++) {
    if (TIER_COINS[t]) next = { ...next, coins: next.coins + TIER_COINS[t]! };
    if (t === 2) next = { ...next, colony: { ...next.colony, freePick: true } };
    if (t === 4) next = receivePiece(next, { uid: QUEEN_THRONE.uid, sprite: QUEEN_THRONE.sprite });
  }
  if (tier > s.colony.tier) next = { ...next, colony: { ...next.colony, tier } };
  return { state: next, tier, newTier: tier > s.colony.tier };
}

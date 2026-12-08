/**
 * The boat at the lake's pier (decided 8/12, reference/docs/lago-ricette.md, "La barca diegetica"):
 * repaired in three stages, at most one a real day (1: hull patched, 2: cabin and motor, 3: the
 * crane with the hook, a trawler). No list of tasks: she finds the parts in the world. The planks
 * float at the canal's mouth and the motor lies on its bottom (both fished, with the quizzes of a
 * fish), the wax is on the hive's edge, the hook in the bucket on the pier. The idea of mending it
 * comes when she has seen both the boat and the canal, in either order. Fitting the parts costs
 * coins: the one step that is not in the world, wanted by the developer.
 */
import type { GameState } from './state';
import { dayKey, dayNumber } from './time';

export type BoatPart = 'planks' | 'wax' | 'motor' | 'hook';
/** where a part waits: the canal's mouth (fished), the hive, the bucket on the pier */
export type PartPlace = 'mouth' | 'hive' | 'bucket';

/**
 * What each stage asks: its parts, and coins to fit them. Coins sized on her real game (8/12,
 * balance-check): she had 40 and earns about 40 a day at the lake. Still to be approved by
 * the developer: change them only here.
 */
export const BOAT_STAGES: readonly { readonly coins: number; readonly parts: readonly BoatPart[] }[] = [
  { coins: 40, parts: ['planks', 'wax'] },
  { coins: 60, parts: ['motor'] },
  { coins: 80, parts: ['hook'] },
];

/** real days without progress after which her thought at the boat points more clearly */
export const STUCK_DAYS = 2;

/** the drawing of each stage (src/assets/sprites/furniture/), 0 = the broken boat */
const SPRITES = ['lakeBoat', 'boatStage1', 'boatStage2', 'boatTrawler'] as const;

/** She means to mend it: she has seen the boat and the canal (a boat already mended counts). */
export function hasIdea(s: GameState): boolean {
  return (s.boat.seen && s.boat.canal) || s.boat.stage > 0;
}

/** the idea just came (it was not there before): its day marks the progress */
function withIdea(before: GameState, after: GameState, now: Date): { state: GameState; idea: boolean } {
  const idea = !hasIdea(before) && hasIdea(after);
  return { state: idea ? { ...after, boat: { ...after.boat, since: dayKey(now) } } : after, idea };
}

/** Her look at the boat: `idea` when, with the canal already seen, it gives her the idea now. */
export function lookAtBoat(s: GameState, now: Date): { state: GameState; idea: boolean } {
  if (s.boat.seen) return { state: s, idea: false };
  return withIdea(s, { ...s, boat: { ...s.boat, seen: true } }, now);
}

/**
 * She has seen the canal: from the reeds that close it, or crossing the bridge over it
 * (`bridgeFirst`: the first time on the bridge, its own line once).
 */
export function seeCanal(s: GameState, now: Date, by: 'reeds' | 'bridge'): { state: GameState; idea: boolean; bridgeFirst: boolean } {
  const bridgeFirst = by === 'bridge' && !s.boat.bridge;
  if (s.boat.canal && !bridgeFirst) return { state: s, idea: false, bridgeFirst: false };
  const after = { ...s, boat: { ...s.boat, canal: true, bridge: s.boat.bridge || by === 'bridge' } };
  return { ...withIdea(s, after, now), bridgeFirst };
}

/**
 * The part waiting at a place now, if any. The planks float at the mouth from the start (she may
 * fish them before she knows what for), the motor lies there after the hull; the wax waits on the
 * hive once she has the idea; the hook is in the bucket once the cabin is on (not the day after:
 * the ghost, who cannot know the date, tells of it from that moment, core/lakeGhost.ts B2).
 */
export function partAt(s: GameState, place: PartPlace): BoatPart | null {
  const { stage, parts } = s.boat;
  const has = (p: BoatPart) => parts.includes(p);
  if (place === 'mouth') {
    if (stage === 0 && !has('planks')) return 'planks';
    if (stage === 1 && !has('motor')) return 'motor';
    return null;
  }
  if (place === 'hive') return stage === 0 && hasIdea(s) && !has('wax') ? 'wax' : null;
  return stage === 2 && !has('hook') ? 'hook' : null;
}

/** A part found: kept (once), and its day marks the progress. */
export function takePart(s: GameState, part: BoatPart, now: Date): GameState {
  const parts = s.boat.parts.includes(part) ? s.boat.parts : [...s.boat.parts, part];
  return { ...s, boat: { ...s.boat, parts, since: dayKey(now) } };
}

/** What she thinks at the boat now (game/boat.ts puts it in words). */
export type BoatThought =
  | { readonly kind: 'looking' }
  | { readonly kind: 'missing'; readonly stage: number; readonly missing: readonly BoatPart[]; readonly clear: boolean }
  | { readonly kind: 'ready'; readonly stage: number; readonly coins: number; readonly missingCoins: number }
  | { readonly kind: 'tomorrow'; readonly stage: number }
  | { readonly kind: 'trawler' };

export function boatThought(s: GameState, now: Date): BoatThought {
  const next = BOAT_STAGES[s.boat.stage];
  if (!next) return { kind: 'trawler' };
  const today = dayKey(now);
  if (s.boat.lastDay === today) return { kind: 'tomorrow', stage: s.boat.stage };
  if (!hasIdea(s)) return { kind: 'looking' };
  const stage = s.boat.stage + 1;
  const missing = next.parts.filter((p) => !s.boat.parts.includes(p));
  if (missing.length) {
    const since = s.boat.since ?? today;
    return { kind: 'missing', stage, missing, clear: dayNumber(today) - dayNumber(since) >= STUCK_DAYS };
  }
  return { kind: 'ready', stage, coins: next.coins, missingCoins: Math.max(0, next.coins - s.coins) };
}

/** One stage repaired: its parts fitted, its coins paid, the day marked. Null when it cannot be. */
export function repairBoat(s: GameState, now: Date): GameState | null {
  const t = boatThought(s, now);
  if (t.kind !== 'ready' || t.missingCoins) return null;
  const used = BOAT_STAGES[s.boat.stage]!.parts;
  const today = dayKey(now);
  return { ...s, coins: s.coins - t.coins, boat: { ...s.boat, stage: t.stage, lastDay: today, since: today, parts: s.boat.parts.filter((p) => !used.includes(p)) } };
}

/** The boat's drawing at this stage; a stage not drawn yet keeps the broken boat's. */
export function boatSprite(stage: number, drawn: (name: string) => boolean): `gen:${string}` {
  const name = SPRITES[Math.min(Math.max(stage, 0), SPRITES.length - 1)]!;
  return `gen:${drawn(name) ? name : SPRITES[0]}`;
}

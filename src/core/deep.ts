/**
 * The Deep Waters (decided 8/12, reference/docs/lago-ricette.md): past the bridge, through the
 * canal, with the trawler. Their casts are apart from the lake's: 6 a real day on top of the 20
 * (so the lake's legendaries stay within reach and the quizzes go up, not down). On screen one
 * line: "Lanci 14 · Abissi 4". The fish that bites is core/bestiary.ts drawCatch(…, 'abissi').
 */
import { castsLeft } from './books';
import type { GameState } from './state';
import { dayKey } from './time';

export const DEEP_CASTS_PER_DAY = 6;

/** The trawler is ready: the canal and the Deep Waters are open (core/boat.ts, stage 3). */
export function deepOpen(s: GameState): boolean {
  return s.boat.stage >= 3;
}

export function deepCastsLeft(s: GameState, now: Date): number {
  const c = s.deep.casts;
  return DEEP_CASTS_PER_DAY - (c?.day === dayKey(now) ? c.count : 0);
}

/** One deep cast, or null when today's are over. */
export function deepCast(s: GameState, now: Date): GameState | null {
  if (deepCastsLeft(s, now) <= 0) return null;
  const day = dayKey(now);
  const count = (s.deep.casts?.day === day ? s.deep.casts.count : 0) + 1;
  return { ...s, deep: { ...s.deep, casts: { day, count } } };
}

/** The casts left today, in one line: the lake's, and the deep ones once they are open. */
export function castsLine(s: GameState, now: Date): string {
  const lake = `Lanci ${castsLeft(s, now)}`;
  return deepOpen(s) ? `${lake} · Abissi ${deepCastsLeft(s, now)}` : lake;
}

/** fish escaped in a row after which the next "Giro di lenza" has one heart more (core/lineLoop.ts) */
const KIND_AFTER = 2;

/** The next fight has a heart more, said nowhere: two fish escaped in a row (it is a gift, it must not frustrate). */
export function extraHeart(s: GameState): boolean {
  return s.deep.snaps >= KIND_AFTER;
}

/**
 * A fight ended: an escaped fish counts (in `deep.snaps`, the saved name from "Tira e molla", when
 * it counted broken lines), a fish landed starts again from zero, letting go (null) changes nothing.
 */
export function afterFight(s: GameState, outcome: 'landed' | 'escaped' | null): GameState {
  if (outcome === null) return s;
  return { ...s, deep: { ...s.deep, snaps: outcome === 'escaped' ? s.deep.snaps + 1 : 0 } };
}

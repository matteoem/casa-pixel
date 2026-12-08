/**
 * "Tira e molla": the deep-water fishing minigame (decided 8/12). The fish has bitten; A held
 * reels it in, but the line tightens. The fish rests and pulls by turns: while it rests she
 * reels (the line stays slack), when it pulls she lets go (the line runs out a little); reeling
 * against a pull tightens the line until it breaks, and the fish is gone (the cast is spent).
 * Every pull tires it: a tired fish rests longer and pulls weaker, so it comes closer. Before a
 * pull it warns (a flick of the tail): the warning is a help, not a test, and a beat late is still
 * fine. The rarer, the stronger, the shorter the warning and the more feints (a warning with no
 * pull after it). No timer: doing nothing, nothing is lost (cozy pillar).
 *
 * Pure: the fight, step by step; scenes/TugScene.ts shows it. Numbers: the starting ones (8/12),
 * to be tuned on the test bench ?tiraemolla=<rarity> and against core/tug.test.ts.
 */
import type { FishKind } from './books';

export interface TugRules {
  /** how fast the line tightens while she reels against a pull (tension a second, 1 = it breaks) */
  readonly strength: number;
  /** how fast she reels it in while it rests (distance a second, from 1 = far to 0 = in the boat) */
  readonly reel: number;
  /** ms of a rest, at least and at most (a tired fish rests up to twice as long) */
  readonly rest: readonly [number, number];
  /** ms of a pull, at least and at most */
  readonly pull: readonly [number, number];
  /** ms of the warning before a pull */
  readonly warn: number;
  /** chance that a warning is a feint: no pull after it */
  readonly feint: number;
  /** ms of pulling that tire it out completely */
  readonly stamina: number;
}

export const TUG: Readonly<Record<FishKind, TugRules>> = {
  comune: { strength: 0.55, reel: 0.3, rest: [1300, 1900], pull: [700, 1000], warn: 700, feint: 0, stamina: 3000 },
  noncomune: { strength: 1.0, reel: 0.26, rest: [1100, 1600], pull: [900, 1300], warn: 600, feint: 0.1, stamina: 4500 },
  raro: { strength: 1.3, reel: 0.23, rest: [900, 1400], pull: [1000, 1500], warn: 500, feint: 0.2, stamina: 6500 },
  leggendario: { strength: 1.6, reel: 0.2, rest: [800, 1200], pull: [1100, 1600], warn: 420, feint: 0.3, stamina: 8000 },
};

/** reeling while it rests keeps the line a little taut, never more than this */
const SNUG = 0.25;
/** how fast the line slackens once she lets go (tension a second) */
const RELAX = 1.2;
/** the line runs out while it pulls and she lets go: its strength times this, a second */
const LINE_OUT = 0.1;
/** reeling against a pull still gains a little: the reel times this */
const AGAINST = 0.15;
/** the first rest, a little shorter: she has just struck, the fish is surprised */
const FIRST_REST = 900;

export type TugPhase = 'rest' | 'warn' | 'pull';

export interface Tug {
  readonly phase: TugPhase;
  /** ms left in this phase */
  readonly left: number;
  /** 1 = as far as the line goes, 0 = in the boat */
  readonly distance: number;
  /** 0 = slack, 1 = it breaks */
  readonly tension: number;
  /** ms it has pulled so far */
  readonly pulled: number;
  /** 0 = fresh, 1 = worn out (from `pulled` and its stamina) */
  readonly tired: number;
  /** pulls started so far (the scene shakes once at each) */
  readonly pulls: number;
  /** this warning is a feint */
  readonly feinting: boolean;
  readonly outcome: 'landed' | 'snapped' | null;
}

/** a repeatable random sequence (mulberry32), for a fight that can be played again */
export function seeded(seed: number): () => number {
  let a = (seed * 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const between = (r: readonly [number, number], rng: () => number) => r[0] + (r[1] - r[0]) * rng();

export function startTug(_kind: FishKind, _rng: () => number): Tug {
  return { phase: 'rest', left: FIRST_REST, distance: 1, tension: 0, pulled: 0, tired: 0, pulls: 0, feinting: false, outcome: null };
}

/** The fight `ms` later, with A held (`holding`) or not. A finished fight does not change. */
export function stepTug(t: Tug, kind: FishKind, ms: number, holding: boolean, rng: () => number): Tug {
  if (t.outcome) return t;
  const r = TUG[kind];
  const dt = ms / 1000;
  const strength = r.strength * (1 - 0.55 * t.tired);
  let { distance, tension, pulled } = t;
  if (holding && t.phase === 'pull') {
    tension += strength * dt;
    distance -= r.reel * AGAINST * dt;
  } else if (holding) {
    distance -= r.reel * dt;
    tension = tension < SNUG ? Math.min(SNUG, tension + 0.8 * dt) : Math.max(SNUG, tension - RELAX * dt);
  } else {
    tension = Math.max(0, tension - RELAX * dt);
    if (t.phase === 'pull') distance += strength * LINE_OUT * dt;
  }
  if (t.phase === 'pull') pulled += ms;
  const tired = Math.min(1, pulled / r.stamina);
  distance = Math.max(0, Math.min(1, distance));
  const base = { ...t, distance, tension: Math.max(0, tension), pulled, tired };
  if (tension >= 1) return { ...base, tension: 1, outcome: 'snapped' };
  if (distance <= 0) return { ...base, outcome: 'landed' };
  const left = t.left - ms;
  if (left > 0) return { ...base, left };
  // the next phase: a rest warns, a warning pulls (or was a feint), a pull rests
  const rest = () => ({ ...base, phase: 'rest' as const, left: between(r.rest, rng) * (1 + tired), feinting: false });
  if (t.phase === 'rest') return { ...base, phase: 'warn', left: r.warn, feinting: rng() < r.feint };
  if (t.phase === 'warn' && !t.feinting) return { ...base, phase: 'pull', left: between(r.pull, rng) * (1 - 0.4 * tired), pulls: t.pulls + 1, feinting: false };
  return rest();
}

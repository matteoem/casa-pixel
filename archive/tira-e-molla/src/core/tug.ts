/**
 * "Tira e molla": the deep-water fishing minigame (decided 8/12, redone 9/12). The fish has
 * bitten; A held reels it in, and reeling tightens the line: she reels and lets go by turns,
 * watching the tension, or it breaks. The fish rests and pulls by turns: a pull tightens the line
 * even when she lets go (the line runs out, up to half the meter), and fast if she holds on,
 * though never so fast she cannot notice and let go (400 ms). So she cannot just hold, nor press at random, nor obey the hint: she has to read
 * the line (the developer, 9/12: "she must not win pressing at random without understanding").
 * Every pull tires the fish: a tired fish rests longer and pulls weaker. Before a pull it warns (a
 * flick of the tail); the rarer, the stronger, the shorter the warning and the more feints. After
 * two broken lines in a row the next fight is a little kinder (`easy`), without saying so. No
 * timer: doing nothing, nothing is lost and nothing breaks (cozy pillar).
 *
 * Pure: the fight, step by step; scenes/TugScene.ts shows it. Numbers tuned on four simulated
 * players in core/tug.test.ts (attentive, always holding, at random, doing nothing).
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
  comune: { strength: 1.2, reel: 0.2, rest: [1300, 1900], pull: [900, 1300], warn: 400, feint: 0.1, stamina: 3000 },
  noncomune: { strength: 1.22, reel: 0.18, rest: [1100, 1600], pull: [1000, 1400], warn: 300, feint: 0.15, stamina: 4500 },
  raro: { strength: 1.24, reel: 0.17, rest: [900, 1400], pull: [1100, 1500], warn: 240, feint: 0.2, stamina: 6500 },
  leggendario: { strength: 1.25, reel: 0.16, rest: [800, 1200], pull: [1200, 1600], warn: 200, feint: 0.3, stamina: 8000 },
};

/** how fast reeling tightens the line while the fish rests (tension a second) */
const TIGHTEN = 0.55;
/** how fast the line slackens once she lets go (tension a second) */
const RELAX = 0.55;
/** a pull she lets run tightens the line at its strength times this, up to CEILING */
const RUN = 0.4;
/** where a pull she lets run stops tightening: half the meter (9/12: higher, it looked about to break by itself) */
const CEILING = 0.5;
/** the line runs out while it pulls and she lets go: its strength times this, a second */
const LINE_OUT = 0.03;
/** reeling against a pull still gains a little: the reel times this */
const AGAINST = 0.15;
/** the first rest, a little shorter: she has just struck, the fish is surprised */
const FIRST_REST = 900;
/** the kinder fight after two broken lines: a longer warning, a weaker fish */
const EASY = { warn: 1.5, strength: 0.85 } as const;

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
  /** the kinder fight, after two broken lines in a row */
  readonly easy: boolean;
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

export function startTug(_kind: FishKind, _rng: () => number, easy = false): Tug {
  return { phase: 'rest', left: FIRST_REST, distance: 1, tension: 0, pulled: 0, tired: 0, pulls: 0, feinting: false, outcome: null, easy };
}

/** The fight `ms` later, with A held (`holding`) or not. A finished fight does not change. */
export function stepTug(t: Tug, kind: FishKind, ms: number, holding: boolean, rng: () => number): Tug {
  if (t.outcome) return t;
  const r = TUG[kind];
  const dt = ms / 1000;
  const strength = r.strength * (1 - 0.55 * t.tired) * (t.easy ? EASY.strength : 1);
  let { distance, tension, pulled } = t;
  if (holding && t.phase === 'pull') {
    tension += strength * dt;
    distance -= r.reel * AGAINST * dt;
  } else if (holding) {
    tension += TIGHTEN * dt;
    distance -= r.reel * dt;
  } else if (t.phase === 'pull') {
    // the line runs out: it tightens, but never past the ceiling while she lets it run
    tension = tension >= CEILING ? tension : Math.min(CEILING, tension + strength * RUN * dt);
    distance += strength * LINE_OUT * dt;
  } else {
    tension = Math.max(0, tension - RELAX * dt);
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
  if (t.phase === 'rest') return { ...base, phase: 'warn', left: r.warn * (t.easy ? EASY.warn : 1), feinting: rng() < r.feint };
  if (t.phase === 'warn' && !t.feinting) return { ...base, phase: 'pull', left: between(r.pull, rng) * (1 - 0.4 * tired), pulls: t.pulls + 1, feinting: false };
  return rest();
}

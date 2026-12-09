/**
 * "Giro di lenza": the deep-water minigame (decided 9/12, it replaces "Tira e molla", which a
 * blind rhythm of short presses always won; v2 the same evening, after the developer played it:
 * frantic, the fish really swim). The fish's shadow swims fast; a finger held on the screen draws
 * a glowing line that fades behind it; any closed shape round the fish, however crooked, fills
 * the bar a bit. The bar drains when the finger is up or nothing closes for a second, and drops
 * when the line breaks (the fish touching it, or a hazard): a heart. Full bar = landed (then the
 * quizzes); hearts at zero = it escapes. No timer: if she does nothing, nothing is lost.
 *
 * Each rarity fights its own way: the common one swims and now and then dashes after a tell; the
 * uncommon one zig-zags and dashes twice in a row; the rare one also dives (bubbles first),
 * hidden, and comes up elsewhere, and opens whirlpools; the legendary one is a little boss: whirlpools and waves cross
 * the water (shown before they bite) and break the line that touches them, and at half bar it
 * rages: faster, more often. Pure: scenes/LineScene.ts shows it.
 * The numbers are the starting ones (9/12), tuned on simulated players (core/lineLoop.test.ts).
 */
import type { FishKind } from './books';

export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface LinePoint extends Point {
  /** ms of the fight when it was drawn (it fades FADE_MS later) */
  readonly at: number;
}

export interface HazardRules {
  /** ms between two hazards, at least and at most */
  readonly every: readonly [number, number];
  /** ms a hazard is shown before it bites */
  readonly warn: number;
  /** a whirlpool: px of radius, ms it lasts once biting */
  readonly whirl: { readonly r: number; readonly live: number };
  /** a wave crossing the whole water: px/s and px of half-width */
  readonly wave: { readonly speed: number; readonly r: number };
  /** share of the hazards that are whirlpools (the rest waves) */
  readonly whirls: number;
}

export interface LoopRules {
  /** share of the bar a loop round the fish fills */
  readonly gain: number;
  /** share of the bar lost a second while the finger is up or nothing closes */
  readonly drain: number;
  /** share of the bar lost when the line breaks */
  readonly snapLoss: number;
  /** px/s while it swims */
  readonly speed: number;
  /** rad/s it may drift off its course */
  readonly turn: number;
  /** per second, the chance of a sudden turn */
  readonly flip: number;
  /** zig-zag: ms per leg and rad off its course (null: swims straight) */
  readonly zigzag: { readonly every: number; readonly angle: number } | null;
  /** ms of swimming between two attacks (a dash, or a dive), at least and at most */
  readonly calm: readonly [number, number];
  /** ms of the tell before a dash (it almost stops, the tail flicks) */
  readonly tell: number;
  readonly dashSpeed: number;
  readonly dashMs: number;
  /** dashes in a row in one attack */
  readonly burst: number;
  /** a dash goes for the line, if there is one (the common fish dashes anywhere: predictable) */
  readonly aim: boolean;
  /** diving: the share of attacks that are dives, ms of bubbles first, ms under */
  readonly dive: { readonly chance: number; readonly bubbles: number; readonly under: number } | null;
  readonly hazards: HazardRules | null;
  /** from half bar on: speed times this, calm and hazard gaps times `gaps` */
  readonly rage: { readonly speed: number; readonly gaps: number } | null;
  /** px from its middle at which the fish touches the line (its shadow is as big as it is rare) */
  readonly radius: number;
}

export const LINE_LOOP: Readonly<Record<FishKind, LoopRules>> = {
  comune: {
    gain: 0.11, drain: 0.1, snapLoss: 0.2, speed: 45, turn: 1.5, flip: 0.15, zigzag: null,
    calm: [3000, 5000], tell: 600, dashSpeed: 150, dashMs: 300, burst: 1, aim: false, dive: null, hazards: null, rage: null, radius: 4,
  },
  noncomune: {
    gain: 0.09, drain: 0.1, snapLoss: 0.2, speed: 55, turn: 2, flip: 0.4, zigzag: { every: 450, angle: 0.6 },
    calm: [2500, 4500], tell: 500, dashSpeed: 170, dashMs: 280, burst: 2, aim: true, dive: null, hazards: null, rage: null, radius: 5,
  },
  raro: {
    gain: 0.11, drain: 0.05, snapLoss: 0.35, speed: 60, turn: 2.4, flip: 0.6, zigzag: null,
    calm: [1500, 2800], tell: 450, dashSpeed: 190, dashMs: 350, burst: 1, aim: true, dive: { chance: 0.35, bubbles: 700, under: 1300 },
    // 9/12, after playing it: diving alone never came at her; only whirlpools, rarer than the
    // legendary's, and the bar drains slower (as the legendary's): dodging them costs time, not progress
    hazards: { every: [5000, 8000], warn: 900, whirl: { r: 14, live: 1500 }, wave: { speed: 120, r: 5 }, whirls: 1 },
    rage: null, radius: 6,
  },
  leggendario: {
    gain: 0.11, drain: 0.05, snapLoss: 0.25, speed: 60, turn: 2.4, flip: 0.6, zigzag: null,
    calm: [2600, 4000], tell: 420, dashSpeed: 190, dashMs: 300, burst: 1, aim: true, dive: null,
    hazards: { every: [3000, 4500], warn: 900, whirl: { r: 14, live: 1500 }, wave: { speed: 120, r: 5 }, whirls: 0.5 },
    rage: { speed: 1.25, gaps: 0.7 }, radius: 7,
  },
};

/** ms a point of the line lives */
export const FADE_MS = 1500;
/** ms without a loop (finger up or down) before the bar starts draining */
export const QUIET_MS = 1000;
/** hearts at the start; one more after two fish escaped in a row (core/deep.ts extraHeart) */
export const HEARTS = 3;
/** ms after a broken line in which nothing can break it again */
export const SAFE_MS = 900;
/** where the fish swims, in game pixels (under the top band, above the hint) */
export const FIELD = { left: 20, right: 252, top: 40, bottom: 150 } as const;
/** px a fish that dived comes up from where it went under, at least */
export const RESURFACE_AWAY = 60;

/** px ahead at which a swimming fish sees the line and turns away from it */
const SHY = 12;
/** px past a whirlpool's edge at which a swimming fish turns away from it */
const WHIRL_SHY = 32;
/** px between two points of the line */
const STEP = 2;
/** px within which the tip, back by an old point, closes the loop */
const CLOSE = 6;
/** px of line before it can close on itself by coming back (a wiggle is not a loop) */
const MIN_LOOP = 30;

export type FishPhase = 'swim' | 'tell' | 'dash' | 'bubbles' | 'under';

export interface Fish extends Point {
  /** its course (the zig-zag swims off it, left and right) */
  readonly heading: number;
  readonly phase: FishPhase;
  /** ms left in this phase (while swimming: until the next attack) */
  readonly left: number;
  /** dashes still to come in this attack */
  readonly dashes: number;
  /** the zig-zag: ms into this leg, and which side */
  readonly zig: number;
  readonly side: 1 | -1;
}

export interface Hazard {
  readonly kind: 'whirl' | 'wave';
  readonly x: number;
  readonly y: number;
  /** a wave's direction of travel (px/s); 0 for a whirlpool */
  readonly vx: number;
  readonly vy: number;
  /** px: a whirlpool's radius, a wave's half-width */
  readonly r: number;
  /** ms still shown before it bites (0: biting) */
  readonly warn: number;
  /** a whirlpool: ms still biting */
  readonly live: number;
}

export type LoopEvent = 'loop' | 'snap' | 'rage';

export interface LoopFight {
  readonly t: number;
  readonly fish: Fish;
  /** the live line, oldest point first */
  readonly line: readonly LinePoint[];
  /** 0-1: full = landed */
  readonly bar: number;
  readonly hearts: number;
  readonly maxHearts: number;
  /** nothing can break the line before this (ms of the fight) */
  readonly safeUntil: number;
  /** ms since the last loop round the fish */
  readonly sinceLoop: number;
  readonly hazards: readonly Hazard[];
  /** ms to the next hazard (legendary only) */
  readonly nextHazard: number;
  /** the legendary from half bar on */
  readonly raging: boolean;
  readonly outcome: 'landed' | 'escaped' | null;
  /** the last thing that happened, for the scene (with the loop that closed, or what broke the line) */
  readonly last: { readonly kind: LoopEvent; readonly at: number; readonly poly?: readonly Point[]; readonly by?: 'fish' | 'whirl' | 'wave' } | null;
  readonly counts: { readonly loops: number; readonly snaps: number; readonly dashes: number; readonly dives: number; readonly hazards: number };
}

/** a repeatable random sequence (mulberry32) */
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

const between = (rng: () => number, [a, b]: readonly [number, number]) => a + rng() * (b - a);
const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const clampX = (x: number) => Math.max(FIELD.left, Math.min(FIELD.right, x));
const clampY = (y: number) => Math.max(FIELD.top, Math.min(FIELD.bottom, y));

/** The fish in the middle of the water; `extraHeart`: one heart more (said nowhere). */
export function startLoop(kind: FishKind, rng: () => number, extraHeart = false): LoopFight {
  const r = LINE_LOOP[kind];
  const hearts = HEARTS + (extraHeart ? 1 : 0);
  const x = (FIELD.left + FIELD.right) / 2 + (rng() - 0.5) * 60;
  const y = (FIELD.top + FIELD.bottom) / 2 + (rng() - 0.5) * 30;
  return {
    t: 0,
    fish: { x, y, heading: rng() * Math.PI * 2, phase: 'swim', left: between(rng, r.calm), dashes: 0, zig: 0, side: 1 },
    line: [],
    bar: 0,
    hearts,
    maxHearts: hearts,
    safeUntil: 0,
    sinceLoop: 0,
    hazards: [],
    nextHazard: r.hazards ? between(rng, r.hazards.every) : Infinity,
    raging: false,
    outcome: null,
    last: null,
    counts: { loops: 0, snaps: 0, dashes: 0, dives: 0, hazards: 0 },
  };
}

/** where a-b crosses c-d, if it does (parallel lines never do) */
function crossing(a: Point, b: Point, c: Point, d: Point): Point | null {
  const den = (b.x - a.x) * (d.y - c.y) - (b.y - a.y) * (d.x - c.x);
  if (den === 0) return null;
  const t = ((c.x - a.x) * (d.y - c.y) - (c.y - a.y) * (d.x - c.x)) / den;
  const u = ((c.x - a.x) * (b.y - a.y) - (c.y - a.y) * (b.x - a.x)) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? { x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) } : null;
}

/**
 * The loop the line closes if its tip goes on to `p`: crossing any older stretch of itself, or
 * back by an older point after a real stretch of line. Forgiving: if one of the loops it closes
 * holds `fish`, that one (a crooked hand-drawn line crosses itself more than once); otherwise
 * the most recent (the line is cut there anyway). The polygon, or null.
 */
export function findLoop(line: readonly Point[], p: Point, fish?: Point): Point[] | null {
  const n = line.length;
  const a = line[n - 1];
  if (!a) return null;
  let first: Point[] | null = null;
  const pick = (poly: Point[]) => {
    first ??= poly;
    return fish !== undefined && inside(fish, poly);
  };
  for (let i = n - 3; i >= 0; i--) {
    const x = crossing(line[i]!, line[i + 1]!, a, p);
    if (x) {
      const poly = [x, ...line.slice(i + 1)];
      if (pick(poly)) return poly;
    }
  }
  let walked = dist(a, p);
  for (let j = n - 1; j > 0; j--) {
    walked += dist(line[j]!, line[j - 1]!);
    if (walked >= MIN_LOOP && dist(line[j - 1]!, p) <= CLOSE) {
      const poly = [...line.slice(j - 1), p];
      if (pick(poly)) return poly;
    }
  }
  return first;
}

/** px² inside a polygon */
export function polyArea(poly: readonly Point[]): number {
  let s = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]!;
    const b = poly[(i + 1) % poly.length]!;
    s += a.x * b.y - b.x * a.y;
  }
  return Math.abs(s) / 2;
}

/** the point is inside the polygon (even-odd rule) */
export function inside(p: Point, poly: readonly Point[]): boolean {
  let yes = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i]!;
    const b = poly[j]!;
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) yes = !yes;
  }
  return yes;
}

/** px from p to the segment a-b */
function toSegment(p: Point, a: Point, b: Point): number {
  const l2 = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
  const k = l2 ? Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / l2)) : 0;
  return Math.hypot(p.x - (a.x + k * (b.x - a.x)), p.y - (a.y + k * (b.y - a.y)));
}

/** the hazard bites the segment a-b (only once it is biting) */
function bites(h: Hazard, a: Point, b: Point): boolean {
  if (h.warn > 0) return false;
  if (h.kind === 'whirl') return toSegment(h, a, b) < h.r;
  // a wave is a band across the whole water: vertical if it travels sideways
  const [u, v, c] = h.vx !== 0 ? [a.x, b.x, h.x] : [a.y, b.y, h.y];
  return (Math.min(u, v) <= c + h.r && Math.max(u, v) >= c - h.r);
}

/** the point of the line closest to p, if there is a line */
function nearest(line: readonly Point[], p: Point): Point | null {
  let best: Point | null = null;
  let bd = Infinity;
  for (const q of line) {
    const d = dist(p, q);
    if (d < bd) {
      best = q;
      bd = d;
    }
  }
  return best;
}

/** A spot far enough from `from`, inside the water. */
function elsewhere(rng: () => number, from: Point): Point {
  for (let tries = 0; tries < 12; tries++) {
    const p = { x: between(rng, [FIELD.left, FIELD.right]), y: between(rng, [FIELD.top, FIELD.bottom]) };
    if (dist(p, from) >= RESURFACE_AWAY) return p;
  }
  // in a cramped corner: the opposite side of the water
  return { x: FIELD.left + FIELD.right - from.x, y: FIELD.top + FIELD.bottom - from.y };
}

interface Swum {
  fish: Fish;
  dashed: boolean;
  dived: boolean;
}

/**
 * The fish for `ms` more: swims, zig-zags, tells and dashes, dives and comes up, bounces off the
 * edges. Swimming it shies away from the line ahead of it (a loop corrals it) and from its own
 * whirlpools: only a dash goes through the line, so what breaks it is an attack she could see
 * coming, not bad luck, and a ring that follows the fish keeps off the whirlpools.
 */
function swim(f: Fish, r: LoopRules, ms: number, rng: () => number, raging: boolean, line: readonly Point[], whirls: readonly Hazard[]): Swum {
  let { x, y, heading, phase, left, dashes, zig, side } = f;
  let dashed = false;
  let dived = false;
  const gaps = raging && r.rage ? r.rage.gaps : 1;
  const fast = raging && r.rage ? r.rage.speed : 1;
  left -= ms;
  if (left <= 0) {
    if (phase === 'swim') {
      if (r.dive && rng() < r.dive.chance) {
        phase = 'bubbles';
        left = r.dive.bubbles;
      } else {
        phase = 'tell';
        left = r.tell;
        dashes = r.burst;
      }
    } else if (phase === 'tell' || (phase === 'dash' && dashes > 0)) {
      // a dash goes for the line (or anywhere): a line drawn round it without looking gets crossed
      phase = 'dash';
      left = r.dashMs;
      const target = r.aim ? nearest(line, { x, y }) : null;
      heading = target ? Math.atan2(target.y - y, target.x - x) + (rng() - 0.5) * 0.5 : rng() * Math.PI * 2;
      dashes--;
      dashed = true;
    } else if (phase === 'bubbles') {
      phase = 'under';
      left = r.dive!.under;
      dived = true;
    } else {
      if (phase === 'under') ({ x, y } = elsewhere(rng, f));
      phase = 'swim';
      left = between(rng, r.calm) * gaps;
    }
  }
  const s = ms / 1000;
  if (phase === 'swim') {
    heading += (rng() - 0.5) * 2 * r.turn * s;
    if (r.flip && rng() < r.flip * s) heading += Math.PI * (0.5 + rng());
  }
  if (r.zigzag) {
    zig += ms;
    if (zig >= r.zigzag.every) {
      zig = 0;
      side = side === 1 ? -1 : 1;
    }
  }
  if (phase !== 'dash' && phase !== 'under') {
    const ahead = heading + (r.zigzag && phase === 'swim' ? side * r.zigzag.angle : 0);
    let near = null as Point | null;
    let nd = Infinity;
    const look = (p: Point, reach: number) => {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < reach && d - reach < nd && (p.x - x) * Math.cos(ahead) + (p.y - y) * Math.sin(ahead) > 0) {
        near = p;
        nd = d - reach;
      }
    };
    for (const p of line) look(p, r.radius + SHY);
    for (const w of whirls) look(w, w.r + WHIRL_SHY);
    if (near) heading = Math.atan2(y - near.y, x - near.x) + (rng() - 0.5) * 0.6;
  }
  // in the tell and the bubbles it almost stops: she can see it coming
  const speed = phase === 'dash' ? r.dashSpeed * fast : phase === 'swim' ? r.speed * fast : phase === 'under' ? 0 : r.speed * 0.15;
  const course = heading + (r.zigzag && phase === 'swim' ? side * r.zigzag.angle : 0);
  x += Math.cos(course) * speed * s;
  y += Math.sin(course) * speed * s;
  if (x < FIELD.left || x > FIELD.right) {
    x = clampX(x);
    heading = Math.PI - heading;
  }
  if (y < FIELD.top || y > FIELD.bottom) {
    y = clampY(y);
    heading = -heading;
  }
  return { fish: { x, y, heading, phase, left, dashes, zig, side }, dashed, dived };
}

/** The hazards `ms` later: shown, biting, moving across, gone; a new one when it is time. */
function stepHazards(f: LoopFight, h: HazardRules, ms: number, rng: () => number, fish: Point, raging: boolean, gaps: number): { hazards: Hazard[]; next: number; spawned: boolean } {
  const s = ms / 1000;
  const hazards: Hazard[] = [];
  for (const z of f.hazards) {
    const warn = Math.max(0, z.warn - ms);
    const moving = z.warn <= 0;
    if (z.kind === 'whirl') {
      const live = moving ? z.live - ms : z.live;
      if (live > 0) hazards.push({ ...z, warn, live });
    } else {
      const x = z.x + (moving ? z.vx * s : 0);
      const y = z.y + (moving ? z.vy * s : 0);
      // a band across the whole water: only the coordinate it travels along says if it is still on it
      const on = z.vx !== 0 ? x >= FIELD.left - 10 && x <= FIELD.right + 10 : y >= FIELD.top - 10 && y <= FIELD.bottom + 10;
      if (on) hazards.push({ ...z, x, y, warn });
    }
  }
  let next = f.nextHazard - ms;
  let spawned = false;
  if (next <= 0) {
    spawned = true;
    next = between(rng, h.every) * gaps;
    if (rng() < h.whirls) {
      // a whirlpool close to the fish: where she is drawing
      const a = rng() * Math.PI * 2;
      const d = 25 + rng() * 30;
      hazards.push({ kind: 'whirl', x: clampX(fish.x + Math.cos(a) * d), y: clampY(fish.y + Math.sin(a) * d), vx: 0, vy: 0, r: h.whirl.r, warn: h.warn, live: h.whirl.live });
    } else {
      // a wave from one side of the water to the other
      const side = Math.floor(rng() * 4);
      const v = h.wave.speed * (raging ? 1.2 : 1);
      const at = [
        { x: FIELD.left - 6, y: 0, vx: v, vy: 0 },
        { x: FIELD.right + 6, y: 0, vx: -v, vy: 0 },
        { x: 0, y: FIELD.top - 6, vx: 0, vy: v },
        { x: 0, y: FIELD.bottom + 6, vx: 0, vy: -v },
      ][side]!;
      hazards.push({ kind: 'wave', ...at, r: h.wave.r, warn: h.warn, live: 0 });
    }
  }
  return { hazards, next, spawned };
}

/**
 * The fight `ms` later, with the tip of the line at `tip` (a finger or A held down) or nowhere
 * (null: the line is let go and disappears).
 */
export function stepLoop(f: LoopFight, kind: FishKind, ms: number, tip: Point | null, rng: () => number): LoopFight {
  if (f.outcome) return f;
  const r = LINE_LOOP[kind];
  const t = f.t + ms;
  let { bar, hearts, safeUntil, sinceLoop, last, raging } = f;
  let { loops, snaps, dashes, dives, hazards: nHazards } = f.counts;
  const gaps = raging && r.rage ? r.rage.gaps : 1;
  const { fish, dashed, dived } = swim(f.fish, r, ms, rng, raging, f.line, f.hazards.filter((h) => h.kind === 'whirl'));
  if (dashed) dashes++;
  if (dived) dives++;
  let hazards = f.hazards;
  let nextHazard = f.nextHazard;
  if (r.hazards) {
    const h = stepHazards(f, r.hazards, ms, rng, fish, raging, gaps);
    hazards = h.hazards;
    nextHazard = h.next;
    if (h.spawned) nHazards++;
  }
  const hidden = fish.phase === 'under';
  let line = f.line.filter((p) => t - p.at < FADE_MS);
  let looped = false;
  if (!tip) line = [];
  else {
    const prev = line[line.length - 1];
    if (!prev || dist(prev, tip) >= STEP) {
      const poly = prev ? findLoop(line, tip, hidden ? undefined : fish) : null;
      if (poly) {
        // round the fish it counts, however crooked; round nothing (or a fish under water) it just cuts the line
        if (!hidden && inside(fish, poly)) {
          looped = true;
          loops++;
          bar = Math.min(1, bar + r.gain);
          last = { kind: 'loop', at: t, poly };
        }
        line = [{ x: tip.x, y: tip.y, at: t }];
      } else line = [...line, { x: tip.x, y: tip.y, at: t }];
    }
  }
  sinceLoop = looped ? 0 : sinceLoop + ms;
  // the bar drains when nothing closes for a while, finger up or down; not while the fish attacks
  // or is under (lifting the finger then is the right move, and there is nothing to loop)
  if (!looped && fish.phase === 'swim' && sinceLoop > QUIET_MS) bar = Math.max(0, bar - (r.drain * ms) / 1000);
  if (r.rage && !raging && bar >= 0.5) {
    raging = true;
    last = { kind: 'rage', at: t };
  }
  const counts = () => ({ loops, snaps, dashes, dives, hazards: nHazards });
  const base = { ...f, t, fish, hazards, nextHazard, raging, sinceLoop };
  if (bar >= 1) return { ...base, line: [], bar: 1, hearts, safeUntil, last, outcome: 'landed', counts: counts() };
  if (t >= safeUntil && line.length > 1) {
    let by: 'fish' | 'whirl' | 'wave' | null = null;
    for (let i = 1; i < line.length && !by; i++) {
      const a = line[i - 1]!;
      const b = line[i]!;
      if (!hidden && toSegment(fish, a, b) < r.radius) by = 'fish';
      else by = hazards.find((z) => bites(z, a, b))?.kind ?? null;
    }
    if (by) {
      hearts--;
      snaps++;
      bar = Math.max(0, bar - r.snapLoss);
      line = [];
      safeUntil = t + SAFE_MS;
      last = { kind: 'snap', at: t, by };
    }
  }
  return { ...base, line, bar, hearts, safeUntil, last, outcome: hearts <= 0 ? 'escaped' : null, counts: counts() };
}

/**
 * "Segui il volo": the insect minigame (decided 4/12). A close-up of the shore, the insect flies
 * about; circles come up on its path, to tap when their ring closes, and trails, to follow with
 * the finger (with the buttons: A, A held). Every note taken tires it (its life), every one missed
 * costs a heart; life at zero = in the net (then the quizzes, as for the fish), hearts at zero =
 * it flies away. Pure: the chart, the judging and the chase; scenes/ChaseScene.ts shows it.
 *
 * The numbers are the starting ones (4/12), to be tuned on the test bench ?retino=<rarity>.
 */
import type { FishKind } from './books';

export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface Note {
  readonly kind: 'tap' | 'trail';
  /** ms from the start of the chase: when the ring closes (a trail: when it starts) */
  readonly at: number;
  readonly x: number;
  readonly y: number;
  /** a trail: how long it lasts in all (ms), there and, with a repeat, back */
  readonly length?: number;
  /** a trail: the channel the head runs along, from (x, y): a curve, as points */
  readonly path?: readonly Point[];
  /** a trail: how many times it turns back at the end (the arrow of osu!), 0 or 1 */
  readonly repeats?: number;
}

export interface ChaseRules {
  /** life of the insect: notes to take */
  readonly hp: number;
  /** misses she can afford, plus one */
  readonly hearts: number;
  /** ms between the end of a note and the next one */
  readonly gap: number;
  /** ± ms of a good tap */
  readonly window: number;
  /** ms the ring takes to close (the note is shown that long before) */
  readonly approach: number;
  /** how many trails, at least and at most */
  readonly trails: readonly [number, number];
  /** ms of a trail */
  readonly trailMs: number;
  /** game pixels from the centre that still count as "on the circle" (the insect may be bigger:
   * the circle is drawn over it, and only the circle counts) */
  readonly radius: number;
  /** chance that a trail turns back at its end */
  readonly reverse: number;
}

export const CHASE: Readonly<Record<FishKind, ChaseRules>> = {
  comune: { hp: 5, hearts: 4, gap: 850, window: 220, approach: 1000, trails: [1, 2], trailMs: 1100, radius: 16, reverse: 0 },
  noncomune: { hp: 7, hearts: 4, gap: 850, window: 200, approach: 950, trails: [2, 2], trailMs: 1050, radius: 15, reverse: 0 },
  raro: { hp: 10, hearts: 4, gap: 900, window: 180, approach: 900, trails: [2, 3], trailMs: 1000, radius: 14, reverse: 0.5 },
  leggendario: { hp: 14, hearts: 4, gap: 950, window: 150, approach: 750, trails: [4, 4], trailMs: 1000, radius: 14, reverse: 0.6 },
};

/** the playing field, in game pixels (the whole screen; the top band holds life and hearts) */
export const BOX = { w: 272, h: 176, top: 22, margin: 30 } as const;

/** a repeatable random sequence (mulberry32) */
function seeded(seed: number): () => number {
  let a = (seed * 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clampX = (x: number) => Math.round(Math.max(BOX.margin, Math.min(BOX.w - BOX.margin, x)));
const clampY = (y: number) => Math.round(Math.max(BOX.top + BOX.margin, Math.min(BOX.h - BOX.margin, y)));

/** a point some way from `from`, in a random direction, kept inside the field */
function hop(rng: () => number, from: Point, min: number, max: number): Point {
  for (let tries = 0; tries < 8; tries++) {
    const a = rng() * Math.PI * 2;
    const d = min + rng() * (max - min);
    // rounded first: clampX/clampY round, so an unrounded point would never match (and every hop
    // fell back to the middle: short channels, an insect huddled in the centre)
    const p = { x: Math.round(from.x + Math.cos(a) * d), y: Math.round(from.y + Math.sin(a) * d) };
    if (p.x === clampX(p.x) && p.y === clampY(p.y)) return p;
  }
  // in a corner: towards the middle
  return { x: clampX((from.x + BOX.w / 2) / 2 + (rng() - 0.5) * 30), y: clampY((from.y + (BOX.top + BOX.h) / 2) / 2 + (rng() - 0.5) * 20) };
}

/** the points a channel is drawn with (a smooth curve) */
const CHANNEL_POINTS = 12;

/** A channel from `from`: a curve 60-100 px long, bent to one side, inside the field. */
function channel(rng: () => number, from: Point): Point[] {
  const end = hop(rng, from, 60, 100);
  const mx = (from.x + end.x) / 2;
  const my = (from.y + end.y) / 2;
  const len = Math.hypot(end.x - from.x, end.y - from.y) || 1;
  const bend = (rng() < 0.5 ? -1 : 1) * (18 + rng() * 22);
  const c = { x: clampX(mx + (-(end.y - from.y) / len) * bend), y: clampY(my + ((end.x - from.x) / len) * bend) };
  return Array.from({ length: CHANNEL_POINTS + 1 }, (_, i) => {
    const k = i / CHANNEL_POINTS;
    const x = (1 - k) * (1 - k) * from.x + 2 * (1 - k) * k * c.x + k * k * end.x;
    const y = (1 - k) * (1 - k) * from.y + 2 * (1 - k) * k * c.y + k * k * end.y;
    return { x: clampX(x), y: clampY(y) };
  });
}

/**
 * The notes of one chase: exactly as many as it can last (life + hearts - 1: by then it is
 * either caught or gone), the trails spread among them, each note a short flight from the end of
 * the one before (it is the insect's path).
 */
export function chart(kind: FishKind, seed: number): Note[] {
  const r = CHASE[kind];
  const rng = seeded(seed + 1);
  // as many as the longest chase: every miss but the last, plus one more for each heart that
  // can come back (a run of HEAL_STREAK perfect notes among the hits before the last)
  const count = r.hp + r.hearts - 1 + Math.floor((r.hp - 1) / HEAL_STREAK);
  const nTrails = r.trails[0] + Math.floor(rng() * (r.trails[1] - r.trails[0] + 1));
  // which notes are trails: never the first (the first touch is a plain circle)
  const slots = Array.from({ length: count - 1 }, (_, i) => i + 1);
  for (let i = slots.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [slots[i], slots[j]] = [slots[j]!, slots[i]!];
  }
  const trailAt = new Set(slots.slice(0, nTrails));
  const notes: Note[] = [];
  let pos: Point = { x: clampX(BOX.w / 2 + (rng() - 0.5) * 80), y: clampY((BOX.top + BOX.h) / 2 + (rng() - 0.5) * 40) };
  let t = r.approach;
  for (let i = 0; i < count; i++) {
    if (i > 0) pos = hop(rng, pos, 34, 90);
    if (trailAt.has(i)) {
      const path = channel(rng, pos);
      const repeats = rng() < r.reverse ? 1 : 0;
      const length = r.trailMs * (1 + repeats);
      notes.push({ kind: 'trail', at: t, x: pos.x, y: pos.y, length, path, repeats });
      pos = repeats ? pos : path[path.length - 1]!;
      t += length + r.gap;
    } else {
      notes.push({ kind: 'tap', at: t, x: pos.x, y: pos.y });
      t += r.gap;
    }
  }
  return notes;
}

/**
 * A tap (or A, with no point) on a note: 'preso' on the circle and in its window; 'presto' on the
 * circle but a little before the window (a miss: or pressing A all the time would always win);
 * 'niente' far too early or away from the circle (a tap on the scenery does not count).
 */
export function judgeTap(note: Note, kind: FishKind, t: number, point?: Point, radius = CHASE[kind].radius): 'preso' | 'presto' | 'niente' {
  const r = CHASE[kind];
  if (point && Math.hypot(point.x - note.x, point.y - note.y) > radius) return 'niente';
  const dt = t - note.at;
  if (Math.abs(dt) <= r.window) return 'preso';
  if (dt < -r.window && dt >= -2 * r.window) return 'presto';
  return 'niente';
}

/** The note's window is over and it was not taken. */
export function missed(note: Note, kind: FishKind, t: number): boolean {
  return t > note.at + CHASE[kind].window;
}

/**
 * Where the head of a trail is at time t: at the start before, along the channel, back again if
 * it turns back, at its last place after.
 */
export function trailHead(note: Note, t: number): Point {
  const path = note.path ?? [{ x: note.x, y: note.y }];
  const passes = 1 + (note.repeats ?? 0);
  const all = Math.max(0, Math.min(1, (t - note.at) / (note.length ?? 1))) * passes;
  const pass = Math.min(passes - 1, Math.floor(all));
  const along = all - pass;
  const f = pass % 2 === 0 ? along : 1 - along;
  const segs = path.length - 1;
  if (segs <= 0) return path[0]!;
  const s = Math.min(segs - 1, Math.floor(f * segs));
  const k = f * segs - s;
  const a = path[s]!;
  const b = path[s + 1]!;
  return { x: Math.round(a.x + (b.x - a.x) * k), y: Math.round(a.y + (b.y - a.y) * k) };
}

/** share of the trail she must follow (finger down and on the head, or A held) */
const FOLLOW = 0.75;
/** share of the trail that makes it "perfetto" (only a word on screen: it counts as any other) */
const FOLLOW_PERFECT = 0.95;

export interface FollowSample {
  readonly t: number;
  readonly down: boolean;
  /** the finger's point; none with the A button (holding is enough) */
  readonly point?: Point;
}

/** One sample on the head: held down and, with the finger, close enough to it. */
export function onHead(note: Note, s: FollowSample, radius: number): boolean {
  if (!s.down) return false;
  if (!s.point) return true;
  const h = trailHead(note, s.t);
  return Math.hypot(s.point.x - h.x, s.point.y - h.y) <= radius * 1.4;
}

/**
 * A trail while she follows it: the share of its samples so far that were on the head, and whether
 * the last one is (what the channel shows live). The final verdict is this same sum at the end.
 */
export function followShare(note: Note, kind: FishKind, samples: readonly FollowSample[], radius = CHASE[kind].radius): { share: number; on: boolean } {
  const during = samples.filter((s) => s.t >= note.at && s.t <= note.at + (note.length ?? 0));
  if (!during.length) return { share: 0, on: false };
  const good = during.filter((s) => onHead(note, s, radius)).length;
  return { share: good / during.length, on: onHead(note, during[during.length - 1]!, radius) };
}

/** A trail followed: the samples taken while it ran, mostly held down and on its head. */
export function trailResult(note: Note, kind: FishKind, samples: readonly FollowSample[], radius = CHASE[kind].radius): boolean {
  return followShare(note, kind, samples, radius).share >= FOLLOW;
}

/** The word for a trail followed: "perfetto" almost all the way on the head, "bene" otherwise. */
export function trailGrade(note: Note, kind: FishKind, samples: readonly FollowSample[], radius = CHASE[kind].radius): 'perfetto' | 'bene' {
  return followShare(note, kind, samples, radius).share >= FOLLOW_PERFECT ? 'perfetto' : 'bene';
}

/** The word for a tap taken: "perfetto" in the middle half of the window, "bene" at its edges. */
export function tapGrade(note: Note, kind: FishKind, t: number): 'perfetto' | 'bene' {
  return Math.abs(t - note.at) <= CHASE[kind].window / 2 ? 'perfetto' : 'bene';
}

/** "Perfetto!" in a row that give back a lost heart (decided 4/12: the legendary ones are tough) */
export const HEAL_STREAK = 3;

export interface Battle {
  readonly kind: FishKind;
  readonly hp: number;
  readonly hearts: number;
  /** the next note */
  readonly index: number;
  readonly outcome: null | 'preso' | 'volato';
  /** "Perfetto!" in a row so far (0..HEAL_STREAK-1) */
  readonly streak: number;
  /** this note gave a heart back (the scene shows "+1 ♥") */
  readonly healed: boolean;
}

export function startBattle(kind: FishKind): Battle {
  return { kind, hp: CHASE[kind].hp, hearts: CHASE[kind].hearts, index: 0, outcome: null, streak: 0, healed: false };
}

/**
 * One note over: taken (one life less) or missed (one heart less). A perfect one adds to the run:
 * HEAL_STREAK of them in a row give back a lost heart (never more than at the start; with all of
 * them the run just starts again). A "Bene" or a miss breaks the run.
 */
export function resolveNote(b: Battle, taken: boolean, perfect = false): Battle {
  if (b.outcome) return b;
  const hp = taken ? b.hp - 1 : b.hp;
  let hearts = taken ? b.hearts : b.hearts - 1;
  let streak = taken && perfect ? b.streak + 1 : 0;
  let healed = false;
  if (streak >= HEAL_STREAK) {
    streak = 0;
    if (hearts < CHASE[b.kind].hearts) {
      hearts++;
      healed = true;
    }
  }
  return { ...b, hp, hearts, index: b.index + 1, streak, healed, outcome: hp <= 0 ? 'preso' : hearts <= 0 ? 'volato' : null };
}

/**
 * The insects of the lake shores (rules of 4/12, on the simulations of her real pace). Three are
 * out at a time, each on a shore of the lake, chosen like the fish (core/draws.ts: rarity by the
 * fish weights, the ones she never caught preferred, a missing legendary guaranteed after a long
 * run without one) among those of this part of the game day. Going after one is a stroke of the
 * net (INSECT_NET a real day) and a chase (core/insectChase.ts), then a few quizzes
 * (INSECT_QUIZ): caught, it is counted with its size and gives a pinch of magic dust, and another
 * one flies in on a free shore; got away, it flies to another free shore and stays out.
 * The Prato Alto (8/12) works the same with its own Minuscoli and places (PLACES).
 */
import type { FishKind } from './books';
import type { Phase } from './calendar';
import { ALL_INSECTS, fieldOf, insectsOf, type Field, type Insect } from '../content/insects';
import { drawCreature } from './draws';
import type { GameState } from './state';
import { dayKey } from './time';

/** how many are out at a time */
export const INSECTS_OUT = 3;
/** the shores around the lake (world/lake.ts INSECT_SPOTS) */
export const SHORES = 6;
/**
 * Each place its own insects, spots, lot and count towards a legendary (the strokes of the net
 * are one for both). The Prato Alto (8/12): its 3 places (world/meadow.ts TINY_SPOTS), two out
 * at a time, so the one that gets away still has somewhere else to go.
 */
const PLACES: Readonly<Record<Field, { readonly out: number; readonly spots: number; readonly lot: 'insectField' | 'tinyField'; readonly pity: 'insects' | 'tiny' }>> = {
  lago: { out: INSECTS_OUT, spots: SHORES, lot: 'insectField', pity: 'insects' },
  prato: { out: 2, spots: 3, lot: 'tinyField', pity: 'tiny' },
};
/** how many are out at a time, and on how many spots, in a place */
export const outIn = (field: Field): { out: number; spots: number } => PLACES[field];
/** strokes of the net a real day (12: about as many insects a day as fish, 4/12) */
export const INSECT_NET = 12;
/** the quizzes after a chase won: the hard part was the chase (4/12) */
export const INSECT_QUIZ: Readonly<Record<FishKind, { readonly quizzes: number; readonly mistakes: number }>> = {
  comune: { quizzes: 2, mistakes: 1 },
  noncomune: { quizzes: 2, mistakes: 1 },
  raro: { quizzes: 3, mistakes: 2 },
  leggendario: { quizzes: 5, mistakes: 2 },
};

const PHASES: readonly Phase[] = ['mattina', 'pomeriggio', 'sera'];

function hash(n: number): number {
  let h = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

/** a repeatable random sequence from a number */
function seeded(seed: number): () => number {
  let a = hash(seed);
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Out = { readonly id: string; readonly shore: number };

const keyOf = (s: GameState) => `${s.calendar.day}:${s.calendar.phase}`;
const caughtIn = (s: GameState) => (id: string) => (s.bestiary.insects[id] ?? 0) > 0;
/** those that can come out now: of this part of the day, or of any */
const poolOf = (s: GameState, field: Field): Insect[] => insectsOf(field).filter((i) => i.moment === s.calendar.phase || i.moment === 'sempre');

/** One more flies in: drawn as the fish are, on a free spot (not `avoid`, unless it is the only one). */
function arrival(s: GameState, field: Field, out: readonly Out[], pity: number, rng: () => number, avoid: number | null): { out: Out; pity: number } {
  const here = new Set(out.map((o) => o.id));
  const pool = poolOf(s, field).filter((i) => !here.has(i.id));
  const all = insectsOf(field).filter((i) => !here.has(i.id));
  const d = drawCreature(pool.length ? pool : all, all, caughtIn(s), pity, rng);
  const taken = new Set(out.map((o) => o.shore));
  const open = Array.from({ length: PLACES[field].spots }, (_, k) => k).filter((k) => !taken.has(k));
  const free = open.filter((k) => k !== avoid).length ? open.filter((k) => k !== avoid) : open;
  const shore = free[Math.min(free.length - 1, Math.floor(rng() * free.length))] ?? 0;
  return { out: { id: d.item.id, shore }, pity: d.pity };
}

/** The lot of a part of the day, drawn from its seed (the same all through it). */
function drawLot(s: GameState, field: Field, roll: number): { out: Out[]; pity: number } {
  const place = PLACES[field];
  const rng = seeded(s.calendar.day * 7 + PHASES.indexOf(s.calendar.phase) + 1000 + roll * 7919 + (field === 'prato' ? 104729 : 0));
  let pity = s.pity[place.pity];
  const out: Out[] = [];
  while (out.length < place.out) {
    const a = arrival(s, field, out, pity, rng, null);
    out.push(a.out);
    pity = a.pity;
  }
  return { out, pity };
}

/** The insects of now written down (the lot drawn when this part of the day began). */
function settle(s: GameState, field: Field): GameState {
  const place = PLACES[field];
  if (s[place.lot]?.key === keyOf(s)) return s;
  const lot = drawLot(s, field, 0);
  return { ...s, [place.lot]: { key: keyOf(s), out: lot.out }, pity: { ...s.pity, [place.pity]: lot.pity } };
}

/** Who is out now, and on which spot (0..SHORES-1 at the lake, 0..2 in the Prato Alto). */
export function insectsOut(s: GameState, field: Field = 'lago'): Out[] {
  return [...(settle(s, field)[PLACES[field].lot]?.out ?? [])];
}

/**
 * She caught one that is out: counted, its size (in its range) and record, the first day the
 * first time, a pinch of magic dust; another one flies in on a free shore. Null when it is not out.
 */
export function catchInsect(
  s0: GameState,
  id: string,
  rng: () => number,
  day: string,
): { state: GameState; first: boolean; record: boolean; size: number } | null {
  const where = fieldOf(id);
  const place = PLACES[where];
  const s = settle(s0, where);
  const field = s[place.lot]!;
  const sp = ALL_INSECTS.find((i) => i.id === id);
  const was = field.out.find((o) => o.id === id);
  if (!sp || !was) return null;
  const [lo, hi] = sp.size;
  const size = lo + Math.min(hi - lo, Math.floor(rng() * (hi - lo + 1)));
  const b = s.bestiary;
  const first = !b.insects[id];
  const best = b.records[id];
  const record = best === undefined || size > best;
  const counted: GameState = {
    ...s,
    bestiary: {
      ...b,
      insects: { ...b.insects, [id]: (b.insects[id] ?? 0) + 1 },
      records: record ? { ...b.records, [id]: size } : b.records,
      firstDay: first ? { ...b.firstDay, [id]: day } : b.firstDay,
    },
    magic: { ...s.magic, dust: s.magic.dust + 1 },
  };
  const rest = field.out.filter((o) => o.id !== id);
  const next = arrival(counted, where, [...rest, was], counted.pity[place.pity], rng, was.shore);
  return {
    state: { ...counted, [place.lot]: { ...field, out: [...rest, next.out] }, pity: { ...counted.pity, [place.pity]: next.pity } },
    first,
    record,
    size,
  };
}

/** It got away (the chase, or the quizzes): it flies to another free shore and stays out. Null when it is not out. */
export function insectEscapes(s0: GameState, id: string, rng: () => number): GameState | null {
  const place = PLACES[fieldOf(id)];
  const s = settle(s0, fieldOf(id));
  const field = s[place.lot]!;
  const was = field.out.find((o) => o.id === id);
  if (!was) return null;
  const taken = new Set(field.out.map((o) => o.shore));
  const free = Array.from({ length: place.spots }, (_, k) => k).filter((k) => !taken.has(k));
  const shore = free[Math.min(free.length - 1, Math.floor(rng() * free.length))] ?? was.shore;
  return { ...s, [place.lot]: { ...field, out: field.out.map((o) => (o.id === id ? { id, shore } : o)) } };
}

/** Strokes of the net left today. */
export function netLeft(s: GameState, now: Date): number {
  const n = s.insectNet;
  return INSECT_NET - (n?.day === dayKey(now) ? n.count : 0);
}

/** One stroke of the net (a chase begun). Null with none left. */
export function useNet(s: GameState, now: Date): GameState | null {
  if (netLeft(s, now) <= 0) return null;
  const day = dayKey(now);
  return { ...s, insectNet: { day, count: (s.insectNet?.day === day ? s.insectNet.count : 0) + 1 } };
}

/** A net ticket (from the weekend merchant) used: 12 more strokes today. Null without one. */
export function useNetTicket(s: GameState, now: Date): GameState | null {
  if (s.netTickets <= 0) return null;
  const day = dayKey(now);
  return { ...s, netTickets: s.netTickets - 1, insectNet: { day, count: (s.insectNet?.day === day ? s.insectNet.count : 0) - INSECT_NET } };
}

/** Caught after the chase: the quizzes answered, with no more mistakes than it allows. */
export function insectLanded(kind: FishKind, answers: readonly boolean[]): boolean {
  const q = INSECT_QUIZ[kind];
  return answers.length >= q.quizzes && answers.filter((a) => !a).length <= q.mistakes;
}

/**
 * A new lot on the shores, now (the dev command ?insetti): another draw for this part of the
 * day. The next part of the day has its usual lot again.
 */
export function respawnInsects(s: GameState, field: Field = 'lago'): GameState {
  const place = PLACES[field];
  const key = keyOf(s);
  const was = s[place.lot];
  const roll = (was?.key === key ? (was.roll ?? 0) : 0) + 1;
  const lot = drawLot(s, field, roll);
  return { ...s, [place.lot]: { key, out: lot.out, roll }, pity: { ...s.pity, [place.pity]: lot.pity } };
}

export interface InsectView extends Insect {
  /** its number in the Bestiario, from 1 */
  readonly number: number;
  readonly caught: number;
  readonly record: number | null;
  readonly firstDay: string | null;
}

/** Every insect of a place in order, numbered, with how many times she caught it (0: still a silhouette). */
export function insectView(s: GameState, field: Field = 'lago'): InsectView[] {
  const b = s.bestiary;
  return insectsOf(field).map((i, k) => ({ ...i, number: k + 1, caught: b.insects[i.id] ?? 0, record: b.records[i.id] ?? null, firstDay: b.firstDay[i.id] ?? null }));
}

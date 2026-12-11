/**
 * The old colony of the Prato Alto (decided 8/12, reference/docs/lago-ricette.md "Passo 3"): the
 * ants' land of origin, behind the crack of the Island's stump. She helps rebuild it in five
 * stages (the door, the storeroom, the mushroom garden, the nursery, the queen's hall: 3 and 4
 * swapped on 10/12, each now opens its room, COLONY_ROOMS), at most
 * one a real day, each asking materials found in the Prato Alto and quizzes answered that real
 * day. The materials show up every real day on a few of its fixed places (MATERIAL_SPOTS, in
 * world/meadow.ts) and are picked with A; she carries them in the Zaino. The stage is what the
 * drawing and the Decana's story follow (content/colony.ts).
 */
import { quizzesOn, type GameState } from './state';
import { dayKey, dayNumber } from './time';

export const MATERIALS = ['seed', 'dew', 'petal', 'crumb', 'twig', 'resin'] as const;
export type Material = (typeof MATERIALS)[number];

/** the fixed places of the Prato Alto where materials can be (world/meadow.ts MATERIAL_PLACES) */
export const MATERIAL_SPOTS = 10;
/** how many of them have something on a real day: one of each, picked with A */
export const MATS_PER_DAY = 5;

/**
 * What each stage asks: materials, and quizzes answered on the same real day. PROVISIONAL
 * (8/12, Claude, to be checked with `balance-check` and the developer; change them only here): 43
 * materials in all, 5 a day, so playing every day the five stages take about 10 days (a stage
 * a day at most); skipping days, about two weeks. The quizzes grow like the boat's (20, 30, 40)
 * and stay under what she does on a lake day (40-190).
 */
export const COLONY_STAGES: readonly { readonly mats: Readonly<Partial<Record<Material, number>>>; readonly quizzes: number }[] = [
  { mats: { seed: 2, twig: 3 }, quizzes: 20 },
  { mats: { seed: 3, crumb: 3, twig: 2 }, quizzes: 30 },
  { mats: { petal: 3, dew: 3, crumb: 2 }, quizzes: 40 },
  { mats: { dew: 3, twig: 2, resin: 3, seed: 2 }, quizzes: 50 },
  { mats: { petal: 3, resin: 4, dew: 2, crumb: 3 }, quizzes: 60 },
];

export interface NextStage {
  /** the stage this one builds (1-5) */
  readonly stage: number;
  readonly mats: Readonly<Partial<Record<Material, number>>>;
  readonly quizzes: number;
  readonly quizzesToday: number;
  /** the materials she still lacks, by kind (empty: she has them all) */
  readonly missing: Readonly<Partial<Record<Material, number>>>;
  readonly missingQuizzes: number;
  /** a stage was already built today: the next one tomorrow */
  readonly doneToday: boolean;
  readonly ready: boolean;
}

/** The next stage to build and what she still lacks for it; null once the colony is rebuilt. */
export function nextStage(s: GameState, now: Date): NextStage | null {
  const st = COLONY_STAGES[s.colony.stage];
  if (!st) return null;
  const today = dayKey(now);
  const quizzesToday = quizzesOn(s, today);
  const missing: Partial<Record<Material, number>> = {};
  for (const m of MATERIALS) {
    const lack = (st.mats[m] ?? 0) - (s.colony.mats[m] ?? 0);
    if (lack > 0) missing[m] = lack;
  }
  const missingQuizzes = Math.max(0, st.quizzes - quizzesToday);
  const doneToday = s.colony.lastDay === today;
  return { stage: s.colony.stage + 1, mats: st.mats, quizzes: st.quizzes, quizzesToday, missing, missingQuizzes, doneToday, ready: !doneToday && !missingQuizzes && !Object.keys(missing).length };
}

/** One stage built: its materials spent, the day marked. Null when it cannot be (see nextStage). */
export function buildStage(s: GameState, now: Date): GameState | null {
  const next = nextStage(s, now);
  if (!next?.ready) return null;
  const mats: Record<string, number> = { ...s.colony.mats };
  for (const [m, n] of Object.entries(next.mats)) {
    const left = (mats[m] ?? 0) - (n ?? 0);
    if (left > 0) mats[m] = left;
    else delete mats[m];
  }
  return { ...s, colony: { ...s.colony, stage: next.stage, lastDay: dayKey(now), mats } };
}

/** a repeatable random sequence from a number */
function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * The materials out today and on which place, without the ones she already picked. The places
 * change every real day; the kinds are those the next stage asks, in its proportions, taken in
 * turn and going on from one day to the next (so two days of picking show every kind). Once the colony is
 * rebuilt every kind in turn: they keep serving crafting and the queen's shop (10/12).
 */
export function materialsOut(s: GameState, now: Date, keepPicked = false): { spot: number; mat: Material }[] {
  const st = COLONY_STAGES[s.colony.stage] ?? { mats: Object.fromEntries(MATERIALS.map((m) => [m, 1])) as Record<Material, number> };
  const today = dayKey(now);
  const n = dayNumber(today);
  const rng = seeded(n * 2654435761);
  const spots = Array.from({ length: MATERIAL_SPOTS }, (_, k) => k);
  for (let i = spots.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [spots[i], spots[j]] = [spots[j]!, spots[i]!];
  }
  // the kinds taken in turn (seed, crumb, twig, seed…), not grouped: two days of picking always
  // show every kind the stage asks (11/12: grouped, the 12 materials of the last stage left a kind
  // out for two days running)
  const left: Partial<Record<Material, number>> = { ...st.mats };
  const cycle: Material[] = [];
  while (MATERIALS.some((m) => (left[m] ?? 0) > 0))
    for (const m of MATERIALS)
      if ((left[m] ?? 0) > 0) {
        cycle.push(m);
        left[m] = left[m]! - 1;
      }
  const picked = s.colony.picked?.day === today ? s.colony.picked.spots : [];
  return spots
    .slice(0, MATS_PER_DAY)
    .map((spot, i) => ({ spot, mat: cycle[(n * MATS_PER_DAY + i) % cycle.length]! }))
    .filter((m) => !picked.includes(m.spot) || keepPicked);
}

/**
 * The kinds the Prato Alto gives today (picked or not) and tomorrow, for the Decana to say (11/12:
 * a kind missing from today's draw read as "hidden somewhere", and the developer looked for it).
 */
export function meadowToday(s: GameState, now: Date): { today: Material[]; tomorrow: Material[] } {
  const kinds = (d: Date) => MATERIALS.filter((m) => materialsOut(s, d, true).some((x) => x.mat === m));
  return { today: kinds(now), tomorrow: kinds(new Date(now.getTime() + 24 * 3600 * 1000)) };
}

/** She picks what is on that place today: one more of its kind. Null when nothing is there. */
export function pickMaterial(s: GameState, spot: number, now: Date): GameState | null {
  const m = materialsOut(s, now).find((x) => x.spot === spot);
  if (!m) return null;
  const day = dayKey(now);
  const spots = s.colony.picked?.day === day ? s.colony.picked.spots : [];
  return { ...s, colony: { ...s.colony, mats: { ...s.colony.mats, [m.mat]: (s.colony.mats[m.mat] ?? 0) + 1 }, picked: { day, spots: [...spots, spot] } } };
}

/** what the storeroom takes for one material of her choice (decided 10/12): any three materials… */
export const BARTER_MATS = 3;
/** …or magic dust, dear on purpose: a material more is a day less (reference/docs/bilancio-colonia.md) */
export const BARTER_DUST = 5;

/**
 * The storeroom's barter, open from stage 2: `pay` is either three materials of any kind or
 * 'dust' (BARTER_DUST pinches); she gets one `want`. Null when it cannot be.
 */
export function barter(s: GameState, pay: 'dust' | Readonly<Partial<Record<Material, number>>>, want: Material): GameState | null {
  if (s.colony.stage < 2) return null;
  if (pay === 'dust') {
    if (s.magic.dust < BARTER_DUST) return null;
    return { ...s, magic: { ...s.magic, dust: s.magic.dust - BARTER_DUST }, colony: { ...s.colony, mats: { ...s.colony.mats, [want]: (s.colony.mats[want] ?? 0) + 1 } } };
  }
  const given = Object.entries(pay) as [Material, number][];
  if (given.reduce((n, [, k]) => n + k, 0) !== BARTER_MATS || given.some(([m, k]) => k < 0 || (s.colony.mats[m] ?? 0) < k)) return null;
  const mats: Record<string, number> = { ...s.colony.mats };
  for (const [m, k] of given) {
    mats[m] = (mats[m] ?? 0) - k;
    if (mats[m]! <= 0) delete mats[m];
  }
  mats[want] = (mats[want] ?? 0) + 1;
  return { ...s, colony: { ...s.colony, mats } };
}

/**
 * The colony is a building she walks into (decided 10/12): one room per stage, the hall with the
 * door, the guest room with the queen. The ids are room ids: they end up in the saves, never rename.
 */
export const COLONY_ROOMS = [
  { id: 'coloniaIngresso', stage: 1 },
  // the hall joins every room (the nursery behind it, the storeroom on its left): open with the
  // door, a ruin with an empty throne until stage 5 brings the queen back (11/12: the plan of 9/12
  // closed it until stage 5, and the nursery and the storeroom could not be reached)
  { id: 'coloniaRegina', stage: 1 },
  { id: 'coloniaMagazzino', stage: 2 },
  { id: 'coloniaFunghi', stage: 3 },
  { id: 'coloniaNursery', stage: 4 },
  { id: 'coloniaOspiti', stage: 5 },
] as const;
export type ColonyRoom = (typeof COLONY_ROOMS)[number]['id'];

/** A room of the colony is open once its stage is built (before, its passage is caved in). */
export function roomOpen(s: GameState, id: ColonyRoom): boolean {
  return s.colony.stage >= (COLONY_ROOMS.find((r) => r.id === id)?.stage ?? Infinity);
}

/** Where the Decana is: outside by the ruin until the storeroom stands, then in it (she runs the barter). */
export function elderRoom(s: GameState): 'prato' | 'coloniaMagazzino' {
  return s.colony.stage >= 2 ? 'coloniaMagazzino' : 'prato';
}

/** The colony's drawing at this stage (src/assets/sprites/furniture/colony0-5: the ruin, then one per stage). */
export function colonySprite(stage: number): `gen:${string}` {
  return `gen:colony${Math.min(Math.max(stage, 0), COLONY_STAGES.length)}`;
}

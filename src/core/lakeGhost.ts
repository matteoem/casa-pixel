/**
 * The ghost of the lake (decided 4/12, story in reference/docs/lago-fantasma.md): when he is there,
 * what he says, what is unlocked. His story is a queue in a fixed order (content/lakeGhost.ts): a
 * milestone unlocks its group, but he says ONE group a meeting, the first unlocked and not heard,
 * so milestones reached together never pour out at once. At most one meeting a part of the game
 * day; with story waiting he is always there, else about one visit in two, never three in a row
 * without him. Before her first fish he does not appear at all.
 */
import { FISH_SPECIES } from '../content/fish';
import { INSECTS } from '../content/insects';
import { GHOST_MOOD, GHOST_NAME, GHOST_STORY } from '../content/lakeGhost';
import { booksView } from './books';
import type { GameState } from './state';

/** how many places of the lake he can be in (world/lake.ts GHOST_SPOTS) */
export const GHOST_SPOT_COUNT = 5;
/** visits in a row without him, once she is up to date, before he surely comes */
const MAX_MISSED = 2;

const caught = (counts: Readonly<Record<string, number>>) => new Set(Object.keys(counts).filter((id) => (counts[id] ?? 0) > 0));

/** The story groups her progress has unlocked, in their order (heard or not). */
export function unlockedStory(s: GameState): string[] {
  const fish = caught(s.bestiary.fish);
  const bugs = caught(s.bestiary.insects);
  const lake = booksView(s).filter((b) => b.lake);
  const pageOf = (id: string) => lake.find((b) => b.id === id)?.pages.some((p) => p.open) ?? false;
  const rare = FISH_SPECIES.some((f) => f.kind === 'raro' && fish.has(f.id)) || INSECTS.some((i) => i.kind === 'raro' && bugs.has(i.id));
  const heard = new Set(s.ghost.heard);
  const when: Readonly<Record<string, boolean>> = {
    S1: fish.size > 0,
    S2: lake.some((b) => b.pages.some((p) => p.have > 0)),
    S3: lake.some((b) => b.pages.some((p) => p.open)),
    S4: pageOf('india'),
    S5: pageOf('messico'),
    S6: pageOf('giappone'),
    S7: pageOf('praga'),
    S8: bugs.size > 0,
    S9: rare,
    S10: lake.some((b) => b.complete),
    B1: s.boat.seen,
    // the hook of his crane: the cabin is on and she has not found it (8/12, the developer): it comes before
    // any other group still waiting, it is first in GHOST_STORY
    B2: s.boat.stage === 2 && !s.boat.parts.includes('hook'),
    S11: fish.has('readingAngler'),
    S12: fish.has('grandChef'),
    S13: fish.has('recipeLeviathan'),
    S14: heard.has('S12') && heard.has('S13'),
    S15: lake.length > 0 && lake.every((b) => b.complete),
  };
  // he only speaks once he has woken up: nothing at all before her first fish
  if (!when.S1) return [];
  return GHOST_STORY.filter((g) => when[g.id]).map((g) => g.id);
}

/** What he says at a meeting now: the next story group, or (up to date) a mood one. Null: nothing yet. */
export function nextLines(s: GameState, rng: () => number): { readonly id: string; readonly lines: readonly string[] } | null {
  const heard = new Set(s.ghost.heard);
  const next = unlockedStory(s).find((id) => !heard.has(id));
  if (next) return GHOST_STORY.find((g) => g.id === next) ?? null;
  if (!heard.has('S1')) return null;
  const mood = GHOST_MOOD.filter((m) => m.id !== s.ghost.last);
  return mood[Math.min(mood.length - 1, Math.floor(rng() * mood.length))] ?? null;
}

const keyOf = (s: GameState) => `${s.calendar.day}:${s.calendar.phase}`;

/**
 * She came to the lake: is he there, and where (0..GHOST_SPOT_COUNT-1, never the spot of last
 * time)? Counts the visits without him once she is up to date.
 */
export function ghostVisit(s: GameState, rng: () => number): { state: GameState; spot: number | null } {
  if (!nextLines(s, rng) || s.ghost.met === keyOf(s)) return { state: s, spot: null };
  const heard = new Set(s.ghost.heard);
  const waiting = unlockedStory(s).some((id) => !heard.has(id));
  if (!waiting && s.ghost.missed < MAX_MISSED && rng() >= 0.5) return { state: { ...s, ghost: { ...s.ghost, missed: s.ghost.missed + 1 } }, spot: null };
  const free = Array.from({ length: GHOST_SPOT_COUNT }, (_, k) => k).filter((k) => k !== s.ghost.spot);
  const spot = free[Math.min(free.length - 1, Math.floor(rng() * free.length))]!;
  return { state: { ...s, ghost: { ...s.ghost, missed: 0, spot } }, spot };
}

/** She met him and he said group `id`: heard (a story one), and no more meetings this part of the day. */
export function ghostMet(s: GameState, id: string): GameState {
  const story = GHOST_STORY.some((g) => g.id === id);
  const heard = story && !s.ghost.heard.includes(id) ? [...s.ghost.heard, id] : s.ghost.heard;
  return { ...s, ghost: { ...s.ghost, heard, met: keyOf(s), last: story ? s.ghost.last : id } };
}

/** His name in the dialogue: unknown until the signature (S12) is heard. */
export function ghostName(s: GameState): string {
  return s.ghost.heard.includes('S12') ? GHOST_NAME.known : GHOST_NAME.unknown;
}

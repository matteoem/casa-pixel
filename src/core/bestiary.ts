/**
 * The Bestiario: every species she has caught, and how many times. Fish first (the recipe lake);
 * other creatures may join it later. The species never changes the numbers of a catch (that is the
 * rarity, core/books.ts): it is looks, a name, a line and a collection. The whole collection gives
 * a piece of furniture, the aquarium.
 */
import { drawCreature } from './draws';
import type { PieceSprite } from '../art/furniture';
import { ALL_FISH, FISH_SPECIES, speciesOf, type Species, type Water } from '../content/fish';
import type { FishKind } from './books';
import { markNew, newUid, receivePiece, registerPiece } from './catalog';
import type { GameState } from './state';

export const AQUARIUM: PieceSprite = 'gen:lakeAquarium';
registerPiece(AQUARIUM, 'Acquario del lago', { w: 2 });

/** A species of that rarity, at random, among the fish of that water. */
export function drawSpecies(kind: FishKind, rng: () => number, water: Water = 'lago'): string {
  const list = speciesOf(water).filter((s) => s.kind === kind);
  return (list[Math.min(list.length - 1, Math.floor(rng() * list.length))] as Species).id;
}

/**
 * The fish that bites on this cast (4/12, core/draws.ts): rarity by the fish weights, the species
 * she never caught preferred, a legendary she misses after LEGEND_PITY casts without one. The
 * state carries the new count of casts since the last legendary (save it with the cast).
 */
export function drawCatch(state: GameState, rng: () => number, water: Water = 'lago'): { kind: FishKind; species: string; state: GameState } {
  // only the fish of that water, with its own count of casts since its last legendary
  const list = speciesOf(water);
  const key = water === 'abissi' ? 'deep' : 'fish';
  const d = drawCreature(list, list, (id) => (state.bestiary.fish[id] ?? 0) > 0, state.pity[key], rng);
  return { kind: d.item.kind, species: d.item.id, state: { ...state, pity: { ...state.pity, [key]: d.pity } } };
}

/** How big this one is, in whole cm, anywhere in the range of its species (both ends included). */
export function drawSize(id: string, rng: () => number): number {
  const [lo, hi] = ALL_FISH.find((s) => s.id === id)?.size ?? [10, 30];
  return lo + Math.min(hi - lo, Math.floor(rng() * (hi - lo + 1)));
}

/** the aquarium is the lake's collection: the deep fish do not count for it */
const allCaught = (fish: Readonly<Record<string, number>>) => FISH_SPECIES.every((s) => (fish[s.id] ?? 0) > 0);

/**
 * She caught one: counted; with its size and the day, the record and the first day too. `first`
 * the first time, `record` when it is her biggest of that species, `complete` when it was the last
 * one missing. A species caught before dates existed keeps no first day (it was not that one).
 */
export function recordCatch(
  state: GameState,
  id: string,
  catchOf?: { size: number; day: string },
): { state: GameState; first: boolean; record: boolean; complete: boolean } {
  const before = state.bestiary.fish;
  const fish = { ...before, [id]: (before[id] ?? 0) + 1 };
  const best = state.bestiary.records[id];
  const record = catchOf !== undefined && (best === undefined || catchOf.size > best);
  const records = record ? { ...state.bestiary.records, [id]: catchOf.size } : state.bestiary.records;
  const firstDay = catchOf && !before[id] ? { ...state.bestiary.firstDay, [id]: catchOf.day } : state.bestiary.firstDay;
  let s: GameState = { ...state, bestiary: { ...state.bestiary, fish, records, firstDay } };
  const complete = !allCaught(before) && allCaught(fish);
  if (complete) {
    const uid = newUid(s, AQUARIUM);
    s = markNew(receivePiece(s, { uid, sprite: AQUARIUM }), uid);
  }
  return { state: s, first: !before[id], record, complete };
}

export interface SpeciesView extends Species {
  /** its number in the Bestiario, from 1 */
  readonly number: number;
  readonly caught: number;
  /** the biggest she caught, in cm (null: none since records exist) */
  readonly record: number | null;
  /** the day of the first catch, YYYY-MM-DD (null: not caught, or before dates existed) */
  readonly firstDay: string | null;
}

/** Every species of a water in order, numbered, with how many times she caught it (0: still a silhouette). */
export function bestiaryView(state: GameState, water: Water = 'lago'): SpeciesView[] {
  const b = state.bestiary;
  return speciesOf(water).map((s, i) => ({ ...s, number: i + 1, caught: b.fish[s.id] ?? 0, record: b.records[s.id] ?? null, firstDay: b.firstDay[s.id] ?? null }));
}

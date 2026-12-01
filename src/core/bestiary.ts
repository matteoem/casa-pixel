/**
 * The Bestiario: every species she has caught, and how many times. Fish first (the recipe lake);
 * other creatures may join it later. The species never changes the numbers of a catch (that is the
 * rarity, core/books.ts): it is looks, a name, a line and a collection. The whole collection gives
 * a piece of furniture, the aquarium.
 */
import type { PieceSprite } from '../art/furniture';
import { FISH_SPECIES, type Species } from '../content/fish';
import type { FishKind } from './books';
import { markNew, newUid, receivePiece, registerPiece } from './catalog';
import type { GameState } from './state';

export const AQUARIUM: PieceSprite = 'gen:lakeAquarium';
registerPiece(AQUARIUM, 'Acquario del lago', { w: 2 });

/** A species of that rarity, at random. */
export function drawSpecies(kind: FishKind, rng: () => number): string {
  const list = FISH_SPECIES.filter((s) => s.kind === kind);
  return (list[Math.min(list.length - 1, Math.floor(rng() * list.length))] as Species).id;
}

const allCaught = (fish: Readonly<Record<string, number>>) => FISH_SPECIES.every((s) => (fish[s.id] ?? 0) > 0);

/** She caught one: counted; `first` the first time, `complete` when it was the last one missing. */
export function recordCatch(state: GameState, id: string): { state: GameState; first: boolean; complete: boolean } {
  const before = state.bestiary.fish;
  const fish = { ...before, [id]: (before[id] ?? 0) + 1 };
  let s: GameState = { ...state, bestiary: { ...state.bestiary, fish } };
  const complete = !allCaught(before) && allCaught(fish);
  if (complete) {
    const uid = newUid(s, AQUARIUM);
    s = markNew(receivePiece(s, { uid, sprite: AQUARIUM }), uid);
  }
  return { state: s, first: !before[id], complete };
}

export interface SpeciesView extends Species {
  readonly caught: number;
}

/** Every species in order, with how many times she caught it (0: still a silhouette). */
export function bestiaryView(state: GameState): SpeciesView[] {
  return FISH_SPECIES.map((s) => ({ ...s, caught: state.bestiary.fish[s.id] ?? 0 }));
}

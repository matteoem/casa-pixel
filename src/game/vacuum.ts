import { ALL_RECIPES } from '../content/cookbook';
import { cookLevelFor, unlockedRecipes } from '../core/cooking';
import { missedDays } from '../core/daily';
import { composeRoom, homeOf } from '../core/home';
import { BASE_INGREDIENTS } from '../core/pantry';
import { dustOf, houseProgress, roomProgress, vacuum, type VacuumResult } from '../core/vacuum';
import { doorAt, isWalkable } from '../world/geometry';
import { ROOMS } from '../world/rooms';
import type { RoomDef, RoomId } from '../world/types';
import { gameNow, now, store } from './store';

/**
 * The vacuum in the game: the floor of each room (as she arranged it), the days missed, and who
 * is holding the vacuum (the house scene registers itself).
 */
const cache = new Map<string, { home: unknown; tiles: string[] }>();

/** The floor she can walk on in a room, as "x,y" (doors excluded). */
export function floorTiles(room: string): string[] {
  const base = ROOMS[room as RoomId] as RoomDef | undefined;
  if (!base) return [];
  const home = store.state.home;
  const hit = cache.get(room);
  if (hit && hit.home === home) return hit.tiles;
  const def = composeRoom(base, homeOf(home, ROOMS), ROOMS);
  const tiles: string[] = [];
  for (let y = 0; y < def.height; y++) for (let x = 0; x < def.width; x++) if (isWalkable(def, x, y) && !doorAt(def, x, y)) tiles.push(`${x},${y}`);
  cache.set(room, { home, tiles });
  return tiles;
}

const missed = () => missedDays(store.state, now());

/** Ingredients that may have rolled under the furniture: the fresh ones of her recipes. */
function strayIngredients(): string[] {
  const open = unlockedRecipes(ALL_RECIPES, cookLevelFor(store.state.cookXp), store.state.bonusRecipes);
  return [...new Set(open.flatMap((r) => r.ingredients).filter((i) => !BASE_INGREDIENTS.includes(i)))];
}

/** Dusty tiles still to clean in a room. */
export function dustIn(room: string): string[] {
  return dustOf(store.state, gameNow(), missed(), floorTiles)[room] ?? [];
}

export function progressOf(room: string): { house: number; room: number } {
  return { house: houseProgress(store.state, gameNow(), missed(), floorTiles), room: roomProgress(store.state, gameNow(), missed(), room, floorTiles) };
}

/** She passed the vacuum over these tiles. */
export function sweep(room: string, tiles: readonly string[]): VacuumResult {
  const r = vacuum(store.state, gameNow(), missed(), room, tiles, floorTiles, strayIngredients());
  if (r.state !== store.state) store.set(r.state);
  return r;
}

/** The scene that draws her: takes the vacuum, puts it away, says if she holds it. */
export interface VacuumHolder {
  holding(): boolean;
  take(): void;
  putAway(): void;
}
let holder: VacuumHolder | null = null;
export function setVacuumHolder(h: VacuumHolder): void {
  holder = h;
}
export function vacuumHolder(): VacuumHolder | null {
  return holder;
}

/** What she found under the dust, said in a few words. */
export const FIND_TEXT: Record<string, string> = {
  monetine: 'Delle monetine!',
  ingrediente: 'Era rotolato qui sotto',
  calzino: 'Un calzino spaiato!',
  mollettone: 'Un mollettone!',
  bottone: 'Un bottone!',
  scontrino: 'Uno scontrino stropicciato.',
};

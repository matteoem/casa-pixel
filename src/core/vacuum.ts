import { applyChore, type GameState, type VacuumDay } from './state';
import { dayKey, dayNumber, isWeekend } from './time';

/**
 * The vacuum cleaner: every day a few rooms have dust on the floor (more if she stayed away);
 * she takes the vacuum from the nook behind the wardrobe and walks over the dust to clean it.
 * A room counts as clean at 85%; the last room completes the "pulire" quest. Now and then
 * something lost turns up under the dust.
 *
 * Tiles are "x,y" strings; `tilesOf(room)` gives the floor she can walk on (the world knows it).
 */
export const DUSTY_ROOMS: readonly string[] = ['salone', 'cucina', 'camera', 'corridoio', 'bagno'];
export const CLEAN_ENOUGH = 0.85;

export type TilesOf = (room: string) => readonly string[];

function hash(n: number): number {
  let h = Math.imul(n ^ 0x27d4eb2f, 0x165667b1);
  h ^= h >>> 15;
  h = Math.imul(h, 0x9e3779b1);
  return (h ^ (h >>> 13)) >>> 0;
}

/** The dusty rooms of a day: 2 (3 at the weekend) plus one per day missed; always the same. */
export function dustyRooms(day: string, weekend: boolean, missed: number): string[] {
  const n = Math.min(DUSTY_ROOMS.length, (weekend ? 3 : 2) + Math.max(0, missed));
  const pool = [...DUSTY_ROOMS];
  const out: string[] = [];
  const base = dayNumber(day) * 97;
  for (let i = 0; i < n; i++) out.push(pool.splice(hash(base + i) % pool.length, 1)[0] as string);
  return out;
}

const cleaningDone = (state: GameState, now: Date) => (state.chores[dayKey(now)] ?? []).includes('pulire');

/** Today's vacuuming: the saved one, or a fresh plan (saved when she starts cleaning). */
function today(state: GameState, now: Date, missed: number): VacuumDay {
  const day = dayKey(now);
  if (state.vacuum?.day === day) return state.vacuum;
  return { day, rooms: dustyRooms(day, isWeekend(now), missed), clean: {}, done: [], found: [] };
}

/** The dusty tiles still to clean, per room (nothing once the house is clean). */
export function dustOf(state: GameState, now: Date, missed: number, tilesOf: TilesOf): Record<string, string[]> {
  if (cleaningDone(state, now)) return {};
  const v = today(state, now, missed);
  const out: Record<string, string[]> = {};
  for (const room of v.rooms) {
    if (v.done.includes(room)) continue;
    const clean = new Set(v.clean[room] ?? []);
    out[room] = tilesOf(room).filter((t) => !clean.has(t));
  }
  return out;
}

function share(v: VacuumDay, room: string, tilesOf: TilesOf): number {
  if (v.done.includes(room)) return 1;
  const tiles = tilesOf(room);
  if (!tiles.length) return 1;
  const clean = new Set(v.clean[room] ?? []);
  return tiles.filter((t) => clean.has(t)).length / tiles.length;
}

/** A room's progress, 0..1 (1 when it counts as clean). */
export function roomProgress(state: GameState, now: Date, missed: number, room: string, tilesOf: TilesOf): number {
  if (cleaningDone(state, now)) return 1;
  const v = today(state, now, missed);
  if (!v.rooms.includes(room)) return 1;
  return Math.min(1, share(v, room, tilesOf) / CLEAN_ENOUGH);
}

/** The whole house, 0..1: the bar on screen. */
export function houseProgress(state: GameState, now: Date, missed: number, tilesOf: TilesOf): number {
  if (cleaningDone(state, now)) return 1;
  const v = today(state, now, missed);
  if (!v.rooms.length) return 1;
  return v.rooms.reduce((n, r) => n + Math.min(1, share(v, r, tilesOf) / CLEAN_ENOUGH), 0) / v.rooms.length;
}

// --- lost things under the dust ------------------------------------------------------------

export interface Find {
  readonly id: string;
  readonly room: string;
  readonly tile: string;
  readonly kind: string;
  readonly coins: number;
  /** an ingredient that ended up on the floor (back in the fridge) */
  readonly ingredient?: string;
}

/** What can turn up, and its little reward. Generic things only: nothing personal. */
export const LOST_THINGS: readonly { readonly kind: string; readonly coins: number }[] = [
  { kind: 'monetine', coins: 5 },
  { kind: 'ingrediente', coins: 1 },
  { kind: 'calzino', coins: 2 },
  { kind: 'mollettone', coins: 2 },
  { kind: 'bottone', coins: 2 },
  { kind: 'scontrino', coins: 2 },
];

/** One or two things a day, hidden on dusty tiles. `ingredients`: what may have rolled away. */
export function findsOf(v: VacuumDay, tilesOf: TilesOf, ingredients: readonly string[] = []): Find[] {
  const base = dayNumber(v.day) * 61;
  const n = 1 + (hash(base) % 2);
  const out: Find[] = [];
  for (let i = 0; i < n && v.rooms.length; i++) {
    const room = v.rooms[hash(base + i * 3 + 1) % v.rooms.length] as string;
    const tiles = tilesOf(room);
    if (!tiles.length) continue;
    const tile = tiles[hash(base + i * 3 + 2) % tiles.length] as string;
    if (out.some((f) => f.room === room && f.tile === tile)) continue;
    const thing = LOST_THINGS[hash(base + i * 3 + 3) % LOST_THINGS.length]!;
    const ingredient = thing.kind === 'ingrediente' && ingredients.length ? ingredients[hash(base + i * 3 + 4) % ingredients.length] : undefined;
    // no ingredient to find: a few coins instead
    const f: Find = ingredient ? { id: `${room}:${tile}`, room, tile, kind: thing.kind, coins: thing.coins, ingredient } : { id: `${room}:${tile}`, room, tile, kind: thing.kind === 'ingrediente' ? 'monetine' : thing.kind, coins: thing.kind === 'ingrediente' ? 3 : thing.coins };
    out.push(f);
  }
  return out;
}

export interface VacuumResult {
  readonly state: GameState;
  /** this pass made the room clean */
  readonly roomDone: boolean;
  /** this pass made the whole house clean: the quest is done (and rewarded) */
  readonly finished: boolean;
  readonly found: readonly Find[];
}

/** She passed the vacuum over `cleaned` tiles of `room`. */
export function vacuum(
  state: GameState,
  now: Date,
  missed: number,
  room: string,
  cleaned: readonly string[],
  tilesOf: TilesOf,
  ingredients: readonly string[] = [],
): VacuumResult {
  const none: VacuumResult = { state, roomDone: false, finished: false, found: [] };
  if (cleaningDone(state, now)) return none;
  const v = today(state, now, missed);
  if (!v.rooms.includes(room) || v.done.includes(room)) return none;
  const tiles = new Set(tilesOf(room));
  const before = new Set(v.clean[room] ?? []);
  const fresh = [...new Set(cleaned)].filter((t) => tiles.has(t) && !before.has(t));
  if (!fresh.length) return none;
  const clean = [...before, ...fresh];
  const roomDone = clean.filter((t) => tiles.has(t)).length / tiles.size >= CLEAN_ENOUGH;
  // what was under these tiles (a room done: the last specks go, and whatever they hid)
  const found = findsOf(v, tilesOf, ingredients).filter((f) => f.room === room && !v.found.includes(f.id) && (roomDone || fresh.includes(f.tile)));
  const pantry: Record<string, number> = { ...state.pantry };
  for (const f of found) if (f.ingredient) pantry[f.ingredient] = (pantry[f.ingredient] ?? 0) + 1;
  const next: VacuumDay = {
    ...v,
    clean: { ...v.clean, [room]: roomDone ? [] : clean },
    done: roomDone ? [...v.done, room] : v.done,
    found: [...v.found, ...found.map((f) => f.id)],
  };
  let s: GameState = { ...state, vacuum: next, pantry, coins: state.coins + found.reduce((n, f) => n + f.coins, 0) };
  const finished = roomDone && v.rooms.every((r) => r === room || v.done.includes(r));
  if (finished) s = applyChore(s, 'pulire', now).state;
  return { state: s, roomDone, finished, found };
}

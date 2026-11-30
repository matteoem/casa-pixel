import type { FurnitureKey } from '../art/furniture';
import { WALL_ROWS } from '../config';
import { covers, isWalkable } from '../world/geometry';
import type { Placement, RoomDef, RoomId } from '../world/types';

/**
 * The house as she arranged it. The floor plan (rooms, walls, doors) is the real one and never
 * changes; built-in pieces (`fixed` in rooms.ts: counters, stove, shower…) stay where they are.
 * Everything else is an item that can be moved, put in the backpack and taken out elsewhere.
 * Until she moves something the house is exactly the default one.
 */
export interface HomeItem {
  /** default pieces: '<room>#<index in rooms.ts>'; things that arrived later: '<sprite>#<n>' */
  readonly uid: string;
  readonly sprite: FurnitureKey;
  /** colour variant (a ramp swap), if she changed it */
  readonly tint?: string;
}

export interface PlacedItem extends HomeItem {
  readonly room: RoomId;
  readonly x: number;
  readonly y: number;
}

export interface HomeState {
  readonly placed: readonly PlacedItem[];
  readonly backpack: readonly HomeItem[];
  /** rooms already furnished here: a room added to the game later gets its default furniture */
  readonly known?: readonly RoomId[];
}

type Rooms = Partial<Record<RoomId, RoomDef>>;

/** How an item is drawn and behaves (everything of a placement except where it is). */
export type Template = Omit<Placement, 'x' | 'y' | 'sprite'>;

/** Things that must always be reachable from the doors: the house has to keep working. */
export const ESSENTIAL = new Set(['letto', 'fornelli', 'lavandino', 'frigo', 'poltrona', 'doccia', 'lavandinoBagno', 'portale']);

/** Templates of pieces bought or received (filled by the catalog). */
const extraTemplates = new Map<string, Template>();
export function registerTemplate(sprite: FurnitureKey, t: Template): void {
  extraTemplates.set(sprite, t);
}

/** Her arrangement, or the default house if she never changed anything. */
export function homeOf(saved: HomeState | null | undefined, rooms: Rooms): HomeState {
  if (!saved) return defaultHome(rooms);
  const known = saved.known ?? [...new Set(saved.placed.map((p) => p.room))];
  const fresh = (Object.keys(rooms) as RoomId[]).filter((id) => !known.includes(id));
  if (!fresh.length && saved.known) return saved;
  const extra = defaultHome(Object.fromEntries(fresh.map((id) => [id, rooms[id]])) as Rooms);
  return { ...saved, placed: [...saved.placed, ...extra.placed], known: [...known, ...fresh] };
}

export function defaultHome(rooms: Rooms): HomeState {
  const placed: PlacedItem[] = [];
  for (const def of Object.values(rooms)) {
    if (!def) continue;
    def.placements.forEach((p, i) => {
      if (!p.fixed) placed.push({ uid: `${def.id}#${i}`, sprite: p.sprite, room: def.id, x: p.x, y: p.y });
    });
  }
  return { placed, backpack: [], known: Object.keys(rooms) as RoomId[] };
}

/** How the item looks and behaves: a default piece keeps its own settings, anything else uses its catalog entry. */
export function templateOf(item: HomeItem, rooms: Rooms): Template {
  const m = /^(\w+)#(\d+)$/.exec(item.uid);
  const def = m ? rooms[m[1] as RoomId] : undefined;
  const original = def?.placements[Number(m?.[2])];
  if (original && original.sprite === item.sprite) {
    const { x: _x, y: _y, sprite: _s, ...rest } = original;
    return rest;
  }
  return extraTemplates.get(item.sprite) ?? {};
}

function asPlacement(item: HomeItem, x: number, y: number, rooms: Rooms): Placement {
  return { ...templateOf(item, rooms), sprite: item.sprite, x, y, ...(item.tint ? { tint: item.tint } : {}) };
}

/** The room as it is now: the fixed pieces plus what she placed there. */
export function composeRoom(def: RoomDef, home: HomeState, rooms: Rooms, skip?: string): RoomDef {
  const fixed = def.placements.filter((p) => p.fixed);
  const mine = home.placed.filter((p) => p.room === def.id && p.uid !== skip).map((p) => asPlacement(p, p.x, p.y, rooms));
  return { ...def, placements: [...fixed, ...mine] };
}

export type PlacementProblem = 'fuori' | 'occupato' | 'blocca';

function footprint(p: Placement): [number, number][] {
  const out: [number, number][] = [];
  for (let dy = 0; dy < (p.h ?? 1); dy++) for (let dx = 0; dx < (p.w ?? 1); dx++) out.push([p.x + dx, p.y + dy]);
  return out;
}

/** Why the item cannot go at (x, y) in this room, or null if it can. */
export function placementProblem(def: RoomDef, home: HomeState, item: HomeItem, x: number, y: number, rooms: Rooms): PlacementProblem | null {
  const others = composeRoom(def, home, rooms, item.uid);
  const p = asPlacement(item, x, y, rooms);
  const layer = p.layer ?? 'object';
  const w = p.w ?? 1;
  if (layer === 'wall') {
    if (y >= WALL_ROWS || x < 1 || x + w - 1 > def.width - 2) return 'fuori';
    for (let c = x; c < x + w; c++) {
      if (def.windows?.includes(c) || def.doors.some((d) => d.y === WALL_ROWS - 1 && d.x === c)) return 'occupato';
      if (others.placements.some((o) => (o.layer ?? 'object') === 'wall' && c >= o.x && c < o.x + (o.w ?? 1))) return 'occupato';
    }
    return null;
  }
  for (const [cx, cy] of footprint(p)) {
    if (cx < 1 || cx > def.width - 2 || cy < WALL_ROWS || cy > def.height - 2) return 'fuori';
    const clash = others.placements.some((o) => {
      const ol = o.layer ?? 'object';
      if (ol === 'wall') return false;
      // a rug goes under furniture, furniture goes on a rug; two of the same layer never overlap
      return ol === layer && covers(o, cx, cy);
    });
    if (clash) return 'occupato';
  }
  const after: RoomDef = { ...others, placements: [...others.placements, p] };
  return stillWorks(after) ? null : 'blocca';
}

/** Every door reaches every other door and every essential piece (from a free tile next to it). */
export function stillWorks(def: RoomDef): boolean {
  const start = def.doors[0];
  if (!start) return true;
  const seen = new Set<string>([`${start.x},${start.y}`]);
  const queue: [number, number][] = [[start.x, start.y]];
  while (queue.length) {
    const [x, y] = queue.shift() as [number, number];
    for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]] as [number, number][]) {
      const k = `${nx},${ny}`;
      if (!seen.has(k) && isWalkable(def, nx, ny)) {
        seen.add(k);
        queue.push([nx, ny]);
      }
    }
  }
  if (!def.doors.every((d) => seen.has(`${d.x},${d.y}`))) return false;
  for (const p of def.placements) {
    if (!p.interact || !ESSENTIAL.has(p.interact) || (p.layer ?? 'object') !== 'object') continue;
    const reachable = footprint(p).some(([x, y]) => [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]].some(([nx, ny]) => seen.has(`${nx},${ny}`)));
    if (!reachable) return false;
  }
  return true;
}

/** Puts the item (from the backpack or from another spot) at (x, y) in the room. Check placementProblem first. */
export function placeItem(home: HomeState, item: HomeItem, room: RoomId, x: number, y: number, _rooms?: Rooms): HomeState {
  const base: HomeItem = { uid: item.uid, sprite: item.sprite, ...(item.tint ? { tint: item.tint } : {}) };
  return {
    placed: [...home.placed.filter((p) => p.uid !== item.uid), { ...base, room, x, y }],
    backpack: home.backpack.filter((b) => b.uid !== item.uid),
  };
}

export function toBackpack(home: HomeState, uid: string): HomeState {
  const it = home.placed.find((p) => p.uid === uid);
  if (!it) return home;
  const { room: _r, x: _x, y: _y, ...item } = it;
  return { placed: home.placed.filter((p) => p.uid !== uid), backpack: [...home.backpack, item] };
}

export function addToBackpack(home: HomeState, item: HomeItem): HomeState {
  return { ...home, backpack: [...home.backpack.filter((b) => b.uid !== item.uid), item] };
}

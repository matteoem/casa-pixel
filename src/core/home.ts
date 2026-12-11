import type { PieceSprite } from '../art/furniture';
import { TILE_SIZE, WALL_ROWS } from '../config';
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
  readonly sprite: PieceSprite;
  /** colour variant (a ramp swap), if she changed it */
  readonly tint?: string;
  /** which way it faces: 0 as drawn; with views 1 side, 2 back, 3 other side; without views 1 = mirrored */
  readonly turn?: number;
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
  /** pieces whose drawing no longer exists in this version: kept, not drawn (see sortOutMissing) */
  readonly asleep?: readonly HomeItem[];
}

type Rooms = Partial<Record<RoomId, RoomDef>>;

/** How an item is drawn and behaves (everything of a placement except where it is). */
export type Template = Omit<Placement, 'x' | 'y' | 'sprite'>;

/** Things that must always be reachable from the doors: the house has to keep working. */
export const ESSENTIAL = new Set(['letto', 'fornelli', 'lavandino', 'frigo', 'poltrona', 'doccia', 'lavandinoBagno', 'portale', 'portaleLago', 'portaleColonia']);

/** Templates of pieces bought or received (filled by the catalog). */
const extraTemplates = new Map<string, Template>();
export function registerTemplate(sprite: PieceSprite, t: Template): void {
  extraTemplates.set(sprite, t);
}

/** Pieces with more than one view: the back and the side (facing right; left is the side mirrored). */
type Shape = Pick<Template, 'w' | 'h' | 'dx' | 'dy' | 'againstWall'>;
interface Views {
  readonly back?: PieceSprite;
  readonly side?: PieceSprite;
  /** footprint / offset of each view, when it differs (a sofa from the side is narrower and deeper) */
  readonly shape?: { readonly front?: Shape; readonly back?: Shape; readonly side?: Shape };
}
const VIEWS = new Map<string, Views>();
export function registerViews(base: PieceSprite, views: Views): void {
  VIEWS.set(base, views);
}

/** The footprint/offset of the view the item shows (empty: as its template says). */
function shapeOf(item: HomeItem): Shape {
  const v = VIEWS.get(item.sprite);
  if (!v?.shape) return {};
  const n = turnsOf(item.sprite);
  const t = (((item.turn ?? 0) % n) + n) % n;
  return (t === 0 ? v.shape.front : t === 2 ? v.shape.back : v.shape.side) ?? {};
}

/** How many ways a piece can face: 4 with its views, 2 (as drawn, mirrored) without. */
export function turnsOf(sprite: PieceSprite): number {
  return VIEWS.has(sprite) ? 4 : 2;
}

/** The sprite actually drawn for the way the item faces, and whether it is mirrored. */
export function appearance(item: HomeItem): { sprite: PieceSprite; flip: boolean } {
  const n = turnsOf(item.sprite);
  const t = (((item.turn ?? 0) % n) + n) % n;
  const v = VIEWS.get(item.sprite);
  if (!v) return { sprite: item.sprite, flip: t === 1 };
  if (t === 1) return { sprite: v.side ?? item.sprite, flip: false };
  if (t === 2) return { sprite: v.back ?? item.sprite, flip: false };
  if (t === 3) return { sprite: v.side ?? item.sprite, flip: true };
  return { sprite: item.sprite, flip: false };
}

/** The id a default piece has in her saved house: its stable name, or (rooms without names) its position. */
function defaultUid(room: RoomId, p: Placement, i: number): string {
  return p.id ? `${room}:${p.id}` : `${room}#${i}`;
}

/**
 * The default piece an id refers to. 'room:name' is the stable form; 'room#i' is how saves
 * counted pieces before: the i-th piece of the room as it was then (pieces added later skipped).
 */
function defaultPiece(uid: string, rooms: Rooms): { room: RoomId; piece: Placement; index: number } | null {
  const named = /^(\w+):(\w+)$/.exec(uid);
  if (named) {
    const def = rooms[named[1] as RoomId];
    const index = def?.placements.findIndex((p) => p.id === named[2]) ?? -1;
    return def && index >= 0 ? { room: def.id, piece: def.placements[index] as Placement, index } : null;
  }
  const old = /^(\w+)#(\d+)$/.exec(uid);
  if (!old) return null;
  const def = rooms[old[1] as RoomId];
  const then = def?.placements.filter((p) => !p.addedLater) ?? [];
  const piece = then[Number(old[2])];
  return def && piece ? { room: def.id, piece, index: def.placements.indexOf(piece) } : null;
}

/** An old-style id becomes the stable one, and a default piece redrawn later takes its new drawing. */
function upgraded<T extends HomeItem>(item: T, rooms: Rooms): T {
  const d = defaultPiece(item.uid, rooms);
  if (!d || d.piece.fixed) return item;
  const uid = defaultUid(d.room, d.piece, d.index);
  if (d.piece.sprite === item.sprite) return { ...item, uid };
  const { turn: _t, ...rest } = item;
  return { ...rest, uid, sprite: d.piece.sprite, ...(d.piece.turn ? { turn: d.piece.turn } : {}) } as T;
}

let spriteExists: (sprite: PieceSprite) => boolean = () => true;

/** How the game tells whether a drawing exists (set by the art; everything exists in the tests). */
export function setSpriteCheck(fn: (sprite: PieceSprite) => boolean): void {
  spriteExists = fn;
}

/**
 * Repair, never crash: a piece whose drawing is gone (renamed or removed in an update) is put to
 * sleep — kept in the save, not drawn — and wakes up in the backpack if the drawing comes back.
 */
function sortOutMissing(home: HomeState): HomeState {
  const asleep = home.asleep ?? [];
  const ok = (i: HomeItem) => spriteExists(i.sprite);
  const missing = [...home.placed, ...home.backpack].filter((i) => !ok(i));
  const woken = asleep.filter(ok);
  if (!missing.length && !woken.length) return home;
  const loose = (i: HomeItem): HomeItem => {
    const { room: _r, x: _x, y: _y, ...rest } = i as PlacedItem;
    return rest;
  };
  const still = [...asleep.filter((i) => !ok(i)), ...missing];
  const { asleep: _a, ...rest } = home;
  return {
    ...rest,
    placed: home.placed.filter(ok),
    backpack: [...home.backpack.filter(ok), ...woken.map(loose)],
    ...(still.length ? { asleep: still } : {}),
  };
}

/** Her arrangement, or the default house if she never changed anything. */
export function homeOf(saved0: HomeState | null | undefined, rooms: Rooms): HomeState {
  return sortOutMissing(arrangement(saved0, rooms));
}

function arrangement(saved0: HomeState | null | undefined, rooms: Rooms): HomeState {
  if (!saved0) return defaultHome(rooms);
  const saved = { ...saved0, placed: saved0.placed.map((p) => upgraded(p, rooms)), backpack: saved0.backpack.map((b) => upgraded(b, rooms)) };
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
      if (!p.fixed && !p.retired) placed.push({ uid: defaultUid(def.id, p, i), sprite: p.sprite, room: def.id, x: p.x, y: p.y, ...(p.turn ? { turn: p.turn } : {}) });
    });
  }
  return { placed, backpack: [], known: Object.keys(rooms) as RoomId[] };
}

/** How the item looks and behaves: a default piece keeps its own settings, anything else uses its catalog entry. */
export function templateOf(item: HomeItem, rooms: Rooms): Template {
  const original = defaultPiece(item.uid, rooms)?.piece;
  if (original && original.sprite === item.sprite) {
    const { x: _x, y: _y, sprite: _s, ...rest } = original;
    return rest;
  }
  return extraTemplates.get(item.sprite) ?? {};
}

let spriteWidth: (sprite: PieceSprite) => number = () => 0;

/** How wide a drawing is in pixels (set by the art; needed to mirror a piece inside its footprint). */
export function setSpriteWidth(fn: (sprite: PieceSprite) => number): void {
  spriteWidth = fn;
}

/**
 * Where and how a piece is drawn at (x, y): the one answer for the house AND for Arreda, so the
 * ghost she moves is exactly what she gets. A mirrored piece is mirrored inside its footprint too
 * (a side view flush with the left wall becomes flush with the right one).
 */
export function placementOf(item: HomeItem, x: number, y: number, rooms: Rooms, widthOf = spriteWidth): Placement {
  const look = appearance(item);
  const p: Placement = {
    ...templateOf(item, rooms),
    // a view can have its own footprint (a sofa seen from the side is narrower and deeper)
    ...shapeOf(item),
    sprite: look.sprite,
    x,
    y,
    ...(look.flip ? { flip: true } : {}),
    ...(item.tint ? { tint: item.tint } : {}),
    // a poster: its frame opens (and shows) that poster
    ...(item.uid.startsWith('poster:') ? { interact: item.uid } : {}),
  };
  const W = look.flip ? widthOf(look.sprite) : 0;
  if (!W) return p;
  return { ...p, dx: (p.w ?? 1) * TILE_SIZE - W - (p.dx ?? 0) };
}

const asPlacement = placementOf;

/** What a 'surface' piece stands on: drawn on its top, in front of it. */
function onTopOf(p: Placement, all: readonly Placement[]): Placement {
  if (p.layer !== 'surface') return p;
  const host = all.find((o) => o.surface && (o.layer ?? 'object') === 'object' && covers(o, p.x, p.y));
  if (!host?.surface) return p;
  return { ...p, dy: (p.dy ?? 0) + host.surface.dy, depthRow: host.y + (host.h ?? 1) };
}

/** The room as it is now: the fixed pieces plus what she placed there. */
export function composeRoom(def: RoomDef, home: HomeState, rooms: Rooms, skip?: string): RoomDef {
  const fixed = def.placements.filter((p) => p.fixed);
  // the piece in her hands is out of the room, and so is what stands on it (it moves with it)
  const out = new Set(skip ? [skip, ...ridersOf(home, skip, rooms).map((r) => r.uid)] : []);
  const mine = home.placed.filter((p) => p.room === def.id && !out.has(p.uid)).map((p) => asPlacement(p, p.x, p.y, rooms));
  const all = [...fixed, ...mine];
  return { ...def, placements: all.map((p) => onTopOf(p, all)) };
}

export type PlacementProblem = 'fuori' | 'occupato' | 'blocca' | 'muro' | 'sopra' | 'stanza';

/** The rooms of her house (the garden too). */
export const HOUSE_ROOMS: readonly RoomId[] = ['salone', 'cucina', 'camera', 'corridoio', 'bagno', 'cortile'];
/**
 * Where Arreda works: her house and the queen's guest room (10/12: until then it opened anywhere,
 * and a piece from the backpack could end up on the lake's path).
 */
export function canArrange(room: RoomId): boolean {
  return HOUSE_ROOMS.includes(room) || room === 'coloniaOspiti';
}

function footprint(p: Placement): [number, number][] {
  const out: [number, number][] = [];
  for (let dy = 0; dy < (p.h ?? 1); dy++) for (let dx = 0; dx < (p.w ?? 1); dx++) out.push([p.x + dx, p.y + dy]);
  return out;
}

/** Why the item cannot go at (x, y) in this room, or null if it can. */
export function placementProblem(def: RoomDef, home: HomeState, item: HomeItem, x: number, y: number, rooms: Rooms): PlacementProblem | null {
  const others = composeRoom(def, home, rooms, item.uid);
  const p = asPlacement(item, x, y, rooms);
  // the portal for the colony leads from the house: never out of it
  if (!canArrange(def.id) || (p.interact === 'portaleColonia' && !HOUSE_ROOMS.includes(def.id))) return 'stanza';
  const layer = p.layer ?? 'object';
  const w = p.w ?? 1;
  if (layer === 'wall') {
    if (y >= WALL_ROWS || x < 1 || x + w - 1 > def.width - 2) return 'fuori';
    // lights (overlay) hang over the pictures and the windows: they only clash with other lights
    const over = Boolean(p.overlay);
    for (let c = x; c < x + w; c++) {
      if (def.doors.some((d) => d.y === WALL_ROWS - 1 && d.x === c)) return 'occupato';
      if (!over && def.windows?.includes(c)) return 'occupato';
      if (others.placements.some((o) => (o.layer ?? 'object') === 'wall' && Boolean(o.overlay) === over && c >= o.x && c < o.x + (o.w ?? 1))) return 'occupato';
    }
    return null;
  }
  if (layer === 'surface') {
    // small things go on a piece of furniture with a top, one per spot, never on the floor
    const host = others.placements.some((o) => o.surface && (o.layer ?? 'object') === 'object' && covers(o, x, y));
    if (!host) return 'sopra';
    if (others.placements.some((o) => o.layer === 'surface' && o.x === x && o.y === y)) return 'occupato';
    return null;
  }
  if (p.againstWall && y !== WALL_ROWS) return 'muro';
  for (const [cx, cy] of footprint(p)) {
    if (cx < 1 || cx > def.width - 2 || cy < WALL_ROWS || cy > def.height - 2) return 'fuori';
    const clash = others.placements.some((o) => {
      const ol = o.layer ?? 'object';
      if (ol === 'wall' || ol === 'surface') return false;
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
    ...home,
    placed: [...home.placed.filter((p) => p.uid !== item.uid), { ...base, ...(item.turn ? { turn: item.turn } : {}), room, x, y }],
    backpack: home.backpack.filter((b) => b.uid !== item.uid),
  };
}

export function toBackpack(home: HomeState, uid: string): HomeState {
  const it = home.placed.find((p) => p.uid === uid);
  if (!it) return home;
  const { room: _r, x: _x, y: _y, ...item } = it;
  return { ...home, placed: home.placed.filter((p) => p.uid !== uid), backpack: [...home.backpack, item] };
}

/** The room as it was at the start: its own pieces back in place, anything she added into the backpack. */
export function resetRoom(home: HomeState, room: RoomId, rooms: Rooms): HomeState {
  const def = rooms[room];
  if (!def) return home;
  const defaults = defaultHome({ [room]: def } as Rooms).placed;
  const ours = new Set(defaults.map((p) => p.uid));
  const added = home.placed.filter((p) => p.room === room && !ours.has(p.uid)).map(({ room: _r, x: _x, y: _y, ...item }) => item);
  return {
    ...home,
    // her own pieces: where they started (even if she had moved them to another room or the backpack)
    placed: [...home.placed.filter((p) => p.room !== room && !ours.has(p.uid)), ...defaults],
    backpack: [...home.backpack.filter((b) => !ours.has(b.uid)), ...added],
  };
}

/** Something stands on top of this piece (it can't be moved until that is taken off). */
export function hasThingsOnTop(def: RoomDef, home: HomeState, uid: string, rooms: Rooms): boolean {
  const it = home.placed.find((p) => p.uid === uid);
  if (!it) return false;
  const me = asPlacement(it, it.x, it.y, rooms);
  if (!me.surface) return false;
  return home.placed.some((o) => o.room === def.id && o.uid !== uid && asPlacement(o, o.x, o.y, rooms).layer === 'surface' && covers(me, o.x, o.y));
}

/** The small things standing on a piece (only pieces with a top carry anything: not rugs). */
export function ridersOf(home: HomeState, uid: string, rooms: Rooms): PlacedItem[] {
  const it = home.placed.find((p) => p.uid === uid);
  if (!it) return [];
  const me = asPlacement(it, it.x, it.y, rooms);
  if (!me.surface || (me.layer ?? 'object') !== 'object') return [];
  return home.placed.filter((o) => o.room === it.room && o.uid !== uid && asPlacement(o, o.x, o.y, rooms).layer === 'surface' && covers(me, o.x, o.y));
}

/**
 * Puts a piece at (x, y) and carries what stands on it: each thing keeps its spot on the top;
 * if that spot is no longer on it (the piece turned and got narrower) it takes the closest free
 * spot of the top, and if there is none it goes in the backpack.
 */
export function placeWithRiders(home: HomeState, item: HomeItem, room: RoomId, x: number, y: number, rooms: Rooms): HomeState {
  const before = home.placed.find((p) => p.uid === item.uid);
  const riders = before ? ridersOf(home, item.uid, rooms) : [];
  let h = placeItem(home, item, room, x, y);
  const top = asPlacement(item, x, y, rooms);
  const cells: [number, number][] = [];
  for (let dy = 0; dy < (top.h ?? 1); dy++) for (let dx = 0; dx < (top.w ?? 1); dx++) cells.push([x + dx, y + dy]);
  for (const r of riders) {
    const tx = x + (r.x - (before?.x ?? x));
    const ty = y + (r.y - (before?.y ?? y));
    const taken = (cx: number, cy: number) => h.placed.some((o) => o.uid !== r.uid && o.room === room && o.x === cx && o.y === cy && asPlacement(o, o.x, o.y, rooms).layer === 'surface');
    const free = [...cells].sort((a, b) => Math.abs(a[0] - tx) + Math.abs(a[1] - ty) - (Math.abs(b[0] - tx) + Math.abs(b[1] - ty))).find(([cx, cy]) => !taken(cx, cy));
    h = free ? placeItem(h, r, room, free[0], free[1]) : toBackpack(h, r.uid);
  }
  return h;
}

/** Into the backpack with what stands on it. */
export function toBackpackWithRiders(home: HomeState, uid: string, rooms: Rooms): HomeState {
  const riders = ridersOf(home, uid, rooms);
  let h = toBackpack(home, uid);
  for (const r of riders) h = toBackpack(h, r.uid);
  return h;
}

export function addToBackpack(home: HomeState, item: HomeItem): HomeState {
  return { ...home, backpack: [...home.backpack.filter((b) => b.uid !== item.uid), item] };
}

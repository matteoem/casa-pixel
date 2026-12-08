import { WALL_ROWS } from '../config';
import type { Dir } from '../input/input';
import type { Door, InteractionId, Placement, RoomDef } from './types';

/** Pure room geometry: what is a wall, what blocks, what you are facing. No Phaser here. */

export const DELTA: Record<Dir, { dx: number; dy: number }> = {
  up: { dx: 0, dy: -1 },
  down: { dx: 0, dy: 1 },
  left: { dx: -1, dy: 0 },
  right: { dx: 1, dy: 0 },
};

/** Last row of the back wall: where back-wall doors sit. */
export const DOOR_ROW = WALL_ROWS - 1;

export function isBackWall(y: number): boolean {
  return y < WALL_ROWS;
}

/** the terrain letters of the forest, which closes an outdoor map, and of the water */
export const FOREST = 'T';
const WATER = 'wrn';

/** the terrain letter of a tile of a map room ('' outside it, or in a room with walls) */
export function terrainAt(room: RoomDef, x: number, y: number): string {
  return room.terrain?.[y]?.[x] ?? '';
}

export function isBoundary(room: RoomDef, x: number, y: number): boolean {
  if (room.terrain) return x <= 0 || x >= room.width - 1 || y <= 0 || y >= room.height - 1 || terrainAt(room, x, y) === FOREST;
  return x <= 0 || x >= room.width - 1 || isBackWall(y) || y >= room.height - 1;
}

export function doorAt(room: RoomDef, x: number, y: number): Door | undefined {
  return room.doors.find((d) => d.x === x && d.y === y);
}

/** Tiles covered by a placement. Wall pieces cover the whole height of the back wall. */
export function covers(p: Placement, x: number, y: number): boolean {
  const w = p.w ?? 1;
  const h = p.h ?? 1;
  if (x < p.x || x >= p.x + w) return false;
  if ((p.layer ?? 'object') === 'wall') return isBackWall(y);
  return y >= p.y && y < p.y + h;
}

function blocks(p: Placement): boolean {
  return p.solid ?? (p.layer ?? 'object') === 'object';
}

/** Open water (a pier over it is not water). */
export function isWater(room: RoomDef, x: number, y: number): boolean {
  const w = room.water;
  if (room.terrain ? !WATER.includes(terrainAt(room, x, y) || '-') : !w || x < w.x0 || x >= w.x1 || y < w.y0 || y >= w.y1) return false;
  return !room.placements.some((p) => p.bridge && covers(p, x, y));
}

export function isWalkable(room: RoomDef, x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= room.width || y >= room.height) return false;
  if (doorAt(room, x, y)) return true;
  if (isBoundary(room, x, y) || isWater(room, x, y)) return false;
  return !room.placements.some((p) => blocks(p) && covers(p, x, y));
}

/**
 * Where the boat can go: open water of a map ('w': not the reeds, not the fog), not through
 * anything standing on it (rocks, reeds, the pier), under a bridge high enough (underpass).
 */
export function isSailable(room: RoomDef, x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= room.width || y >= room.height || terrainAt(room, x, y) !== 'w') return false;
  return !room.placements.some((p) => covers(p, x, y) && (p.bridge ? !p.underpass : blocks(p)));
}

/** What the player examines when pressing A while facing tile (x, y). */
export function interactionAt(room: RoomDef, x: number, y: number): InteractionId | undefined {
  const hits = room.placements.filter((p) => p.interact && (p.layer ?? 'object') !== 'floor' && covers(p, x, y));
  // What stands on top of a table wins, then objects in front, then things hung on the wall.
  const hit = hits.find((p) => p.layer === 'surface') ?? hits.find((p) => (p.layer ?? 'object') === 'object') ?? hits[0];
  if (hit?.interact) return hit.interact;
  if (!room.terrain && isBackWall(y) && room.windows?.includes(x)) return 'finestra';
  if (isWater(room, x, y)) return room.waterInteract ?? 'acqua';
  if (isBoundary(room, x, y) && !doorAt(room, x, y)) return room.wallInteract ?? 'muro';
  return undefined;
}

/** Which way the screen slides when leaving through this door. */
export function exitDirection(room: RoomDef, door: Door): Dir {
  if (isBackWall(door.y)) return 'up';
  if (door.y >= room.height - 1) return 'down';
  return door.x <= 0 ? 'left' : 'right';
}

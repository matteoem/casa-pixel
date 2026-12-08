/**
 * The Deep Waters (decided 8/12): a map bigger than the screen, all water, crossed only by boat
 * (the camera follows, world/camera.ts). The canal comes in from the forest at the bottom: there
 * the way back to the lake. Rocks and reeds here and there, six fishing spots where something
 * moves under the surface (A beside one: a deep cast, "Tira e molla"), fog all around, and far in
 * the fog to the north the Island: A by its landing and she goes ashore (world/island.ts).
 */
import { DEEP_MAP } from '../content/deep';
import type { PieceSprite } from '../art/furniture';
import type { Placement, RoomDef } from './types';

/** where the boat comes in from the canal, heading north */
export const DEEP_ARRIVE = { x: 24, y: 33 } as const;
/** in the canal at this row or below, the boat is back in the forest: the lake */
export const DEEP_EXIT_Y = 37;

/** The fishing spots: bubbles and a shadow going round; A within a tile of one casts. */
export const DEEP_SPOTS: readonly { readonly x: number; readonly y: number }[] = [
  { x: 10, y: 11 },
  { x: 36, y: 10 },
  { x: 23, y: 17 },
  { x: 8, y: 23 },
  { x: 39, y: 23 },
  { x: 16, y: 29 },
];

/** The Island in the fog, far to the north: where its drawing stands (px from the map's corner, its middle and its bottom). */
export const ISLAND_FAR = { cx: 24 * 16, bottom: 6 * 16 + 4 } as const;
/** the landing under the Island, in its bay: A within a tile of it and she goes ashore (and comes back here) */
export const ISLAND_DOCK = { x: 24, y: 7 } as const;

/**
 * Drawings that may come later: until a sheet has them, the scene draws the lake's instead
 * (rocks, reeds). The names are the final ones.
 */
export const DEEP_FALLBACK: Readonly<Record<string, PieceSprite>> = {
  'gen:deepRock1': 'gen:shoreRocks',
  'gen:deepRock2': 'gen:shoreStones',
  'gen:deepReeds': 'gen:shoreReeds',
};

type Piece = Omit<Placement, 'fixed'>;

const ROCKS: readonly Piece[] = [
  { sprite: 'gen:deepRock1', x: 14, y: 13, w: 2, interact: 'scoglioAbissi' },
  { sprite: 'gen:deepRock2', x: 30, y: 12, w: 2, interact: 'scoglioAbissi' },
  { sprite: 'gen:deepRock1', x: 5, y: 17, w: 2, interact: 'scoglioAbissi' },
  { sprite: 'gen:deepRock1', x: 32, y: 19, w: 2, interact: 'scoglioAbissi' },
  { sprite: 'gen:deepRock2', x: 19, y: 23, w: 2, interact: 'scoglioAbissi' },
  { sprite: 'gen:deepRock1', x: 28, y: 27, w: 2, interact: 'scoglioAbissi' },
  { sprite: 'gen:deepRock2', x: 41, y: 14, w: 2, interact: 'scoglioAbissi' },
  // a mooring post with its lantern, by the mouth of the canal: the way home
  { sprite: 'gen:deepPost', x: 22, y: 32, dx: -4, interact: 'paloAbissi', light: { r: 26, cx: 12, cy: 6 } },
];

/** a number from 0 to 1 that is always the same for a tile */
function hash(x: number, y: number): number {
  let n = (x * 374761393 + y * 668265263) >>> 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) & 0xffff) / 0xffff;
}

/** reeds on most of the reed tiles */
function reeds(): Placement[] {
  const out: Placement[] = [];
  DEEP_MAP.forEach((row, y) =>
    [...row].forEach((c, x) => {
      if (c !== 'r' || hash(x * 3, y * 5) < 0.25) return;
      out.push({ sprite: 'gen:deepReeds', x, y, dx: -4 + Math.floor(hash(y, x) * 4), fixed: true });
    }),
  );
  return out;
}

export const DEEP: RoomDef = {
  id: 'abissi',
  name: 'Acque Profonde',
  width: DEEP_MAP[0]!.length,
  height: DEEP_MAP.length,
  floor: ['floorMeadow0'],
  terrain: DEEP_MAP,
  palette: 'deep',
  wallInteract: 'boscoLago',
  water: { x0: 3, y0: 6, x1: DEEP_MAP[0]!.length - 3, y1: 35 },
  waterInteract: 'abissi',
  doors: [],
  placements: [...ROCKS.map((p) => ({ ...p, fixed: true })), ...reeds()],
};

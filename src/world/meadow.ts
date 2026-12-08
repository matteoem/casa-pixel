/**
 * The Prato Alto (decided 8/12): the small world behind the crack of the Island's stump, a map
 * bigger than the screen (the camera follows her). The coarse maze of content/meadow.ts made into
 * tiles: the walls are tufts of giant grass (a drawing every three tiles of a row, the top row of
 * each wall left to the painted grass so the tips do not hide the lane above), the earth is
 * painted (art/lakeGround.ts, look 'prato'), the giant things are landmarks. In the clearing in
 * the middle the old colony (its drawing follows the stages, core/colony.ts) with the Decana
 * beside it; the places of the materials and of the Minuscoli in the lanes; the crack to the
 * south is the way in and out.
 */
import { MEADOW_COARSE } from '../content/meadow';
import type { PieceSprite } from '../art/furniture';
import type { Placement, RoomDef } from './types';

/** tiles of one character of the coarse map */
const K = 3;

/** the coarse map in tiles: '#' blades of grass (T), the rest the ground it says */
function expand(coarse: readonly string[]): string[] {
  const rows: string[] = [];
  coarse.forEach((line) => {
    for (let j = 0; j < K; j++)
      rows.push(
        [...line]
          .map((c) => {
            // the crack's corner: two rows of lane, then the grass closing the map
            const ch = c === '#' ? 'T' : c === 'm' ? 'm' : c === 'p' ? 'p' : c === 'E' ? (j < K - 1 ? 'p' : 'T') : 'g';
            return ch.repeat(K);
          })
          .join(''),
      );
  });
  return rows;
}

export const MEADOW_MAP: readonly string[] = expand(MEADOW_COARSE);
const W = MEADOW_MAP[0]!.length;
const H = MEADOW_MAP.length;

/** where she appears, coming in through the crack (facing the maze) */
export const PRATO_ARRIVE = { x: 22, y: 30 } as const;
/** the old colony's footprint (its drawing changes with the stages, all 64 px wide but the last) */
export const COLONY_AT = { x: 20, y: 16, w: 4, h: 2 } as const;
export const COLONY = 'coloniaPrato';
export const ELDER = 'decana';

/** The fixed places of the materials (core/colony.ts MATERIAL_SPOTS: place k = MATERIAL_PLACES[k]). */
export const MATERIAL_PLACES: readonly { readonly x: number; readonly y: number }[] = [
  { x: 4, y: 4 },
  { x: 16, y: 4 },
  { x: 22, y: 4 },
  { x: 40, y: 7 },
  { x: 28, y: 10 },
  { x: 10, y: 13 },
  { x: 37, y: 19 },
  { x: 4, y: 22 },
  { x: 16, y: 25 },
  { x: 34, y: 25 },
];

/** The places of the Minuscoli (core/insects.ts field 'prato': place k = TINY_SPOTS[k]), in quiet corners. */
export const TINY_SPOTS: readonly { readonly x: number; readonly y: number }[] = [
  { x: 7, y: 28 },
  { x: 31, y: 11 },
  { x: 40, y: 27 },
];

type Piece = Omit<Placement, 'fixed'>;

const PIECES: readonly Piece[] = [
  // the way in and out
  { sprite: 'gen:antCrack', x: 22, y: 31, interact: 'fessuraPrato', shadow: false },
  // the clearing: the colony, the Decana, a mushroom and a drop of dew
  { sprite: 'gen:colony0', ...COLONY_AT, interact: COLONY },
  { sprite: 'gen:antElder', x: 25, y: 17, interact: ELDER, shadow: false },
  { sprite: 'gen:giantMushroom', x: 18, y: 21, w: 3, dx: 4, interact: 'fungoGigante' },
  { sprite: 'gen:giantDew', x: 26, y: 20, dx: -2, interact: 'rugiadaGigante' },
  // the giant things, landmarks along the lanes (never across a whole lane)
  { sprite: 'gen:giantPage', x: 3, y: 3, w: 4, dx: 2, interact: 'paginaGigante' },
  { sprite: 'gen:giantCrumb', x: 30, y: 3, w: 3, interact: 'bricolaGigante' },
  { sprite: 'gen:giantThimble', x: 33, y: 9, w: 2, dx: -2, interact: 'ditaleGigante' },
  { sprite: 'gen:giantCap', x: 36, y: 29, w: 3, dx: 3, interact: 'tappoGigante' },
  { sprite: 'gen:giantPebble', x: 9, y: 27, w: 3, dx: 5, interact: 'sassoGigante' },
  { sprite: 'gen:giantMushroom', x: 6, y: 15, w: 3, dx: 4, interact: 'fungoGigante' },
  { sprite: 'gen:giantDew', x: 13, y: 9, dx: -2, interact: 'rugiadaGigante' },
];

/** a number from 0 to 1 that is always the same for a tile */
function hash(x: number, y: number): number {
  let n = (x * 374761393 + y * 668265263) >>> 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) & 0xffff) / 0xffff;
}

const isGrass = (x: number, y: number) => (MEADOW_MAP[y]?.[x] ?? 'T') === 'T';
export const GRASS_WALLS: readonly PieceSprite[] = ['gen:grassWall1', 'gen:grassWall2'];

/**
 * The tufts of the walls: one every three tiles of a row of grass (45 px over 48), two drawings,
 * some mirrored. Not on the top row of a wall: its drawing would stand over the lane above.
 */
function tufts(): Placement[] {
  const out: Placement[] = [];
  for (let y = 0; y < H; y++)
    for (let x0 = 0; x0 < W; x0 += K) {
      const xs = [x0, x0 + 1, x0 + 2].filter((x) => x < W && isGrass(x, y) && isGrass(x, y - 1));
      if (!xs.length) continue;
      const w = xs.length;
      const h = hash(x0, y);
      out.push({ sprite: GRASS_WALLS[h < 0.5 ? 0 : 1]!, x: xs[0]!, y, w, dx: Math.round((w * 16 - 45) / 2) + Math.round((hash(y, x0) - 0.5) * 4), flip: hash(x0 * 3, y * 5) < 0.5, layer: 'object', solid: false, shadow: false, fixed: true });
    }
  return out;
}

export const MEADOW: RoomDef = {
  id: 'prato',
  name: 'Il Prato Alto',
  width: W,
  height: H,
  floor: ['floorMeadow0'],
  terrain: MEADOW_MAP,
  palette: 'prato',
  wallInteract: 'erbaPrato',
  doors: [],
  placements: [...PIECES.map((p) => ({ ...p, fixed: true })), ...tufts()],
};

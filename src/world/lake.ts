/**
 * The recipe lake: one map bigger than the screen (content/lake.ts), the camera follows her
 * (world/camera.ts). The lake in the middle, the ring path around it, a corner for each kind of
 * insect (the wheat in the west, the flowers in the east, the orchard with the hives in the
 * north-east, the undergrowth in the north-west, the reeds in the south-west), the portal home on
 * the south shore with the pier beside it. No walls and no doors: the forest closes the map.
 * Fishing works from any tile facing the water, and from the pier.
 */
import { LAKE_MAP } from '../content/lake';
import type { PieceSprite } from '../art/furniture';
import type { Placement, RoomDef } from './types';

/** in front of the portal home, on the south shore: where she arrives from the garden */
export const LAKE_ARRIVE = { x: 27, y: 32 } as const;

/**
 * Where the ghost of the lake can be (core/lakeGhost.ts, spot k = GHOST_SPOTS[k]) and his pose
 * there (frames of src/assets/ghost.png; `flip` mirrors it). Always on the shore, looking at the
 * water (5/12): on the bench, at the end of the pier, by the reeds of the south shore, on the
 * west shore, on the sand of the east shore.
 */
export const GHOST_SPOTS: readonly { readonly x: number; readonly y: number; readonly pose: GhostPose; readonly flip?: boolean; readonly onFurniture?: boolean }[] = [
  { x: 23, y: 29, pose: 'sit-back', onFurniture: true },
  { x: 31, y: 29, pose: 'back' },
  { x: 20, y: 28, pose: 'back' },
  { x: 9, y: 20, pose: 'left', flip: true },
  { x: 38, y: 26, pose: 'left' },
];
export type GhostPose = 'front' | 'front-2' | 'back' | 'left' | 'sit' | 'sit-back' | 'hands' | 'bowed';
/** the frames of the strip, left to right (tools/cut_ghost.py) */
export const GHOST_FRAMES: readonly GhostPose[] = ['front', 'front-2', 'back', 'left', 'sit', 'sit-back', 'hands', 'bowed'];

/**
 * Where the insect of each shore of core/insects.ts sits (shore k = INSECT_SPOTS[k]): the south
 * meadow, the flowers, the orchard, the north shore, the undergrowth, the wheat.
 */
export const INSECT_SPOTS: readonly { readonly x: number; readonly y: number }[] = [
  { x: 8, y: 31 },
  { x: 47, y: 18 },
  { x: 39, y: 7 },
  { x: 23, y: 5 },
  { x: 7, y: 8 },
  { x: 3, y: 20 },
];

const H = LAKE_MAP.length;
const W = LAKE_MAP[0]!.length;
const at = (x: number, y: number) => LAKE_MAP[y]?.[x] ?? 'T';
const open = (x: number, y: number) => !'Twr'.includes(at(x, y));

type Piece = Omit<Placement, 'fixed'>;
const fixed = (ps: readonly Piece[]): Placement[] => ps.map((p) => ({ ...p, fixed: true }));

/** the things of the lake, corner by corner */
const PIECES: readonly Piece[] = [
  // the south shore: the portal home, the pier, the lanterns, the bucket of folded pages
  { sprite: 'gen:portalLake', x: 27, y: 31, w: 2, interact: 'portaleLagoRitorno', light: { r: 34, cx: 16, cy: 20 } },
  // the pier's drawing is 36 px wide: two tiles to walk on, its 2 px each side over the water
  { sprite: 'gen:lakePier', x: 31, y: 29, w: 2, h: 2, dx: -2, layer: 'floor', bridge: true },
  { sprite: 'gen:lakeLantern', x: 25, y: 31, interact: 'lanternaLago', light: { r: 30, cx: 12, cy: 6 } },
  { sprite: 'gen:lakeLantern', x: 35, y: 31, interact: 'lanternaLago', light: { r: 30, cx: 12, cy: 6 } },
  { sprite: 'gen:paperBucket', x: 33, y: 31, interact: 'secchioLago' },
  // moored beside the pier, its bow to the middle of the lake: she reaches it from the pier's end
  { sprite: 'gen:lakeBoat', x: 33, y: 29, w: 2, interact: 'barcaLago' },
  { sprite: 'gen:pageTree', x: 10, y: 30, w: 2, interact: 'alberoPagine' },
  { sprite: 'gen:shoreBench', x: 22, y: 29, w: 3, interact: 'panchinaLago' },
  { sprite: 'gen:shoreFlowers', x: 8, y: 33, w: 2, interact: 'fioriLago' },
  { sprite: 'gen:shoreRocks', x: 40, y: 35, w: 2, interact: 'sassiLago' },
  // on the water: lilies, rocks, reeds by the shores
  { sprite: 'gen:lakeLily', x: 15, y: 14, layer: 'floor' },
  { sprite: 'gen:lakeLily', x: 17, y: 15, layer: 'floor' },
  { sprite: 'gen:lakeLily', x: 33, y: 13, layer: 'floor' },
  { sprite: 'gen:lakeLily', x: 35, y: 20, layer: 'floor' },
  { sprite: 'gen:lakeLily', x: 24, y: 25, layer: 'floor' },
  { sprite: 'gen:lakeLily', x: 12, y: 18, layer: 'floor' },
  { sprite: 'gen:shoreRocks', x: 20, y: 17, w: 2 },
  { sprite: 'gen:shoreRocks', x: 34, y: 22, w: 2 },
  { sprite: 'gen:lakeReeds', x: 11, y: 13, interact: 'canneLago' },
  { sprite: 'gen:lakeReeds', x: 31, y: 11, interact: 'canneLago' },
  { sprite: 'gen:lakeReeds', x: 39, y: 16, interact: 'canneLago' },
  // the orchard of the north-east, with the hives: the bees
  { sprite: 'gen:shoreLemonTree', x: 35, y: 4, w: 2, dx: -8, interact: 'limoneLago' },
  { sprite: 'gen:shoreLemonTree', x: 40, y: 5, w: 2, dx: -8, interact: 'limoneLago' },
  { sprite: 'gen:shoreLemonTree', x: 44, y: 8, w: 2, dx: -8, interact: 'limoneLago' },
  { sprite: 'gen:insectHive', x: 38, y: 6, w: 2, interact: 'arniaLago' },
  { sprite: 'gen:insectHive', x: 42, y: 10, w: 2, interact: 'arniaLago' },
  // the undergrowth of the north-west: the beetles
  { sprite: 'gen:shoreLog', x: 6, y: 5, w: 3, interact: 'troncoLago' },
  { sprite: 'gen:shoreMushrooms', x: 12, y: 4, w: 2, interact: 'funghiLago' },
  { sprite: 'gen:shoreMushrooms', x: 4, y: 10, w: 2, interact: 'funghiLago' },
  { sprite: 'gen:shoreOak', x: 9, y: 6, dx: -16 },
  // the north shore
  { sprite: 'gen:shoreLog', x: 28, y: 4, w: 3, interact: 'troncoLago' },
  { sprite: 'gen:shoreStones', x: 20, y: 6, w: 2, interact: 'sassiLago' },
  { sprite: 'gen:shoreBush', x: 31, y: 3, w: 2 },
  // the wheat of the west: the grasshoppers
  { sprite: 'gen:shoreHay', x: 3, y: 15, w: 2, interact: 'pagliaLago' },
  { sprite: 'gen:shoreHay', x: 3, y: 25, w: 2, interact: 'pagliaLago' },
  // the flowers of the east: the butterflies
  { sprite: 'gen:shoreFlowers', x: 46, y: 15, w: 2, interact: 'fioriLago' },
  { sprite: 'gen:shoreFlowers', x: 45, y: 26, w: 2, interact: 'fioriLago' },
  { sprite: 'gen:shoreBerryBush', x: 47, y: 21, w: 2, interact: 'fioriLago' },
];

/** a number from 0 to 1 that is always the same for a tile */
function hash(x: number, y: number): number {
  let n = (x * 374761393 + y * 668265263) >>> 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) & 0xffff) / 0xffff;
}

/** the trees along the edge of the forest, in front of the painted canopy (every two or three tiles) */
const TREES: readonly PieceSprite[] = ['gen:shoreOak', 'gen:shoreBirch', 'gen:lakePine', 'gen:shoreOak', 'gen:lakePine'];
const TREE_W: Readonly<Record<string, number>> = { 'gen:shoreOak': 48, 'gen:shoreBirch': 31, 'gen:lakePine': 32 };

function edgeTrees(): Placement[] {
  const out: Placement[] = [];
  const taken = (x: number, y: number) => out.some((p) => Math.abs(p.x - x) < 3 && Math.abs(p.y - y) < 2);
  for (let y = 1; y < H - 1; y++)
    for (let x = 1; x < W - 1; x++) {
      if (at(x, y) !== 'T') continue;
      // a forest tile on the edge: open ground below it, beside it or above it
      const edge = open(x, y + 1) || open(x - 1, y) || open(x + 1, y) || open(x, y - 1);
      // never just below an insect's place: its crown would hide it
      const hides = INSECT_SPOTS.some((s) => y > s.y && y - s.y <= 3 && Math.abs(x - s.x) <= 2);
      if (!edge || hides || hash(x, y) < 0.35 || taken(x, y)) continue;
      const sprite = TREES[Math.floor(hash(y, x) * TREES.length)]!;
      out.push({ sprite, x, y, dx: -Math.round(((TREE_W[sprite] ?? 32) - 16) / 2), fixed: true });
    }
  return out;
}

/** the reed bed of the south-west (the water insects): reeds on most of its tiles, two kinds */
function reedBed(): Placement[] {
  const out: Placement[] = [];
  LAKE_MAP.forEach((row, y) =>
    [...row].forEach((c, x) => {
      if (c !== 'r' || hash(x * 3, y * 5) < 0.2) return;
      const big = hash(x, y * 7) < 0.6;
      out.push({ sprite: big ? 'gen:shoreReeds' : 'gen:lakeReeds', x, y, dx: big ? -4 + Math.floor(hash(y, x) * 4) : Math.floor(hash(y, x) * 3), fixed: true });
    }),
  );
  return out;
}

export const LAKE: RoomDef = {
  id: 'lago',
  name: 'Lago delle ricette',
  width: W,
  height: H,
  floor: ['floorMeadow0', 'floorMeadow1', 'floorMeadow2'],
  terrain: LAKE_MAP,
  wallInteract: 'boscoLago',
  // the box around the water (glints, the fish's shadows pick their spots in it); the water itself is in the map
  water: (() => {
    const ys = LAKE_MAP.map((r, y) => (/[wr]/.test(r) ? y : -1)).filter((y) => y >= 0);
    const xs = LAKE_MAP.flatMap((r) => [...r].map((c, x) => ('wr'.includes(c) ? x : -1)).filter((x) => x >= 0));
    return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs) + 1, y1: Math.max(...ys) + 1 };
  })(),
  waterInteract: 'lago',
  doors: [],
  placements: [...fixed(PIECES), ...reedBed(), ...edgeTrees()],
};

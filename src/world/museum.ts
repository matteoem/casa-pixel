/**
 * The rooms of the ants' museum, built from the groups of creatures (content/museum.ts): three
 * rooms only. The entrance with the guide ant in the middle, the big fish hall on the left and the
 * big insect hall on the right: halls bigger than the screen, the camera follows her
 * (world/camera.ts). In a hall every group has its own corner, with its own floor, and every
 * creature its own case (reference: reference/pacchetti/lago/03-04).
 *
 * Inside a corner the cases stand in rows. A drawing is taller than its footprint (three-quarter
 * view), so the rows are as far apart as the drawings are tall: a case never hides the walkway in
 * front of the row behind it.
 */
import { creaturePx, HALLS } from '../content/museum';
import { ALL_INSECTS } from '../content/insects';
import type { PieceSprite } from '../art/furniture';
import type { TileKey } from '../art/tiles';
import type { Placement, RoomDef, RoomId } from './types';
import { WALL_ROWS } from '../config';

interface Box {
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
}

export interface CaseDef {
  readonly sprite: PieceSprite;
  /** footprint width in tiles (2 rows deep) */
  readonly w: number;
  /** size of the drawing in px */
  readonly wPx: number;
  readonly hPx: number;
  /**
   * Where the creature lives, px from the drawing's top-left corner: the water (or the air) of
   * the front of the glass, measured on the drawings. An open display: the space over it.
   */
  readonly inside: Box;
  /** an open display (no glass): the creature over it, not inside */
  readonly open?: boolean;
}

const CASES = {
  // the drawn cases (sheets 16-17): three-quarter view, taller than their footprint
  tankSmall: { sprite: 'gen:museumTankSmall', w: 3, wPx: 48, hPx: 62, inside: { x0: 4, y0: 12, x1: 42, y1: 37 } },
  tankMedium: { sprite: 'gen:museumTankMedium', w: 5, wPx: 80, hPx: 78, inside: { x0: 3, y0: 12, x1: 71, y1: 49 } },
  tankLong: { sprite: 'gen:museumTankLong', w: 10, wPx: 160, hPx: 91, inside: { x0: 8, y0: 14, x1: 153, y1: 65 } },
  tankAbyss: { sprite: 'gen:museumTankAbyss', w: 10, wPx: 160, hPx: 128, inside: { x0: 9, y0: 16, x1: 152, y1: 89 } },
  insectCase: { sprite: 'gen:insectCase', w: 4, wPx: 64, hPx: 73, inside: { x0: 3, y0: 15, x1: 50, y1: 48 } },
  insectNightCase: { sprite: 'gen:insectNightCase', w: 4, wPx: 64, hPx: 75, inside: { x0: 3, y0: 15, x1: 50, y1: 50 } },
  flowerbed: { sprite: 'gen:insectFlowerbed', w: 6, wPx: 96, hPx: 49, inside: { x0: 8, y0: -40, x1: 88, y1: 20 }, open: true },
  log: { sprite: 'gen:insectLog', w: 4, wPx: 64, hPx: 42, inside: { x0: 4, y0: -40, x1: 60, y1: 16 }, open: true },
  hive: { sprite: 'gen:insectHive', w: 2, wPx: 32, hPx: 53, inside: { x0: -12, y0: -40, x1: 44, y1: 16 }, open: true },
  reeds: { sprite: 'gen:insectReeds', w: 3, wPx: 48, hPx: 47, inside: { x0: 0, y0: -40, x1: 48, y1: 16 }, open: true },
  plant: { sprite: 'gen:museumPlant', w: 2, wPx: 32, hPx: 48, inside: { x0: -12, y0: -40, x1: 44, y1: 16 }, open: true },
} as const satisfies Record<string, CaseDef>;

/** the legendary insect of each family, on its open display */
const LEGEND_STAND = { butterflies: CASES.flowerbed, beetles: CASES.log, bees: CASES.hive, hoppers: CASES.plant, water: CASES.reeds, night: CASES.flowerbed, tiny: CASES.hive } as const;

/** The case of a creature: fish by their size (small tanks up to 32 px), insects in glass (the legendary ones in the open). */
export function caseFor(id: string): CaseDef {
  const bug = ALL_INSECTS.find((i) => i.id === id);
  if (bug) {
    if (bug.kind === 'leggendario') return LEGEND_STAND[bug.family];
    return bug.family === 'night' ? CASES.insectNightCase : CASES.insectCase;
  }
  const px = creaturePx(id);
  return px <= 32 ? CASES.tankSmall : px <= 52 ? CASES.tankMedium : px <= 72 ? CASES.tankLong : CASES.tankAbyss;
}

export const MUSEUM_ENTRANCE = 'museo' as const;
export const FISH_HALL = 'museoPesci' as const;
export const INSECT_HALL = 'museoInsetti' as const;
/** where she appears in the entrance, coming in through the crack (and in front of the way out) */
export const MUSEUM_ARRIVE = { x: 8, y: 4 } as const;

/** the entrance: one screen */
const W = 17;
const H = 11;
/** the side doors of the entrance */
const DOOR_Y = 9;

/** the halls: 80 x 37 tiles (about 4.7 x 3.4 screens): 40 cases with room around them */
export const HALL_W = 80;
/** the fish hall is wider: the Deep Waters' corner ("Abissi", 8/12) at its far end */
export const ABYSS_W = 44;
export const FISH_HALL_W = HALL_W + ABYSS_W;
/** the insect hall is wider too: the Minuscoli's corner (8/12) at its far end */
export const TINY_W = 28;
export const INSECT_HALL_W = HALL_W + TINY_W;
export const HALL_H = 37;
/** the doorway between a hall and the entrance, on the hall's side wall */
const HALL_DOOR_Y = 17;

/** A corner of a hall: where a group stands, on its own floor (x1, y1 excluded). */
export interface Corner extends Box {
  readonly hall: string;
  readonly floor: readonly TileKey[];
  /** the things that are not cases, in order of importance: what makes the corner tell its story */
  readonly props: readonly Prop[];
}

/** a piece of decor: its drawing, its footprint width in tiles (one deep) and how tall it is */
interface Prop {
  readonly sprite: PieceSprite;
  readonly w: number;
  readonly hPx: number;
}

const PROP = {
  rocks: { sprite: 'gen:shoreRocks', w: 2, hPx: 23 },
  stones: { sprite: 'gen:shoreStones', w: 2, hPx: 16 },
  reeds: { sprite: 'gen:shoreReeds', w: 2, hPx: 32 },
  flowers: { sprite: 'gen:shoreFlowers', w: 2, hPx: 16 },
  berries: { sprite: 'gen:shoreBerryBush', w: 2, hPx: 24 },
  bush: { sprite: 'gen:shoreBush', w: 2, hPx: 24 },
  hay: { sprite: 'gen:shoreHay', w: 2, hPx: 32 },
  fence: { sprite: 'gen:shoreFence', w: 3, hPx: 24 },
  log: { sprite: 'gen:shoreLog', w: 3, hPx: 24 },
  mushrooms: { sprite: 'gen:shoreMushrooms', w: 2, hPx: 16 },
  pond: { sprite: 'gen:museumPond', w: 4, hPx: 46 },
  plant: { sprite: 'gen:museumPlant', w: 2, hPx: 48 },
  bench: { sprite: 'gen:museumBench', w: 3, hPx: 28 },
  lemon: { sprite: 'gen:shoreLemonTree', w: 3, hPx: 55 },
} as const satisfies Record<string, Prop>;

const tilesOf = (name: string, n: number) => Array.from({ length: n }, (_, k) => `floor${name}${k}`) as TileKey[];

/** the lake's corners, from the left wall of the old 80-tile hall: moved right by ABYSS_W */
const LAKE_FISH_CORNERS: readonly Corner[] = [
  // the far corner of the lake: the legendary fish, the grand finale
  { hall: 'museoGiganti', x0: 1, y0: 3, x1: 29, y1: 21, floor: tilesOf('Deep', 3), props: [PROP.rocks, PROP.plant, PROP.stones] },
  { hall: 'museoMorbide', x0: 1, y0: 22, x1: 29, y1: 36, floor: tilesOf('Rug', 1), props: [PROP.bench, PROP.plant, PROP.bench] },
  { hall: 'museoFiume', x0: 31, y0: 3, x1: 79, y1: 17, floor: tilesOf('River', 3), props: [PROP.reeds, PROP.rocks, PROP.reeds, PROP.stones] },
  { hall: 'museoFondale', x0: 31, y0: 18, x1: 55, y1: 36, floor: tilesOf('Sand', 3), props: [PROP.stones, PROP.rocks, PROP.stones] },
  // by the doorway to the entrance: the little ones
  { hall: 'museoPesciolini', x0: 55, y0: 18, x1: 79, y1: 36, floor: tilesOf('Pebble', 3), props: [PROP.pond, PROP.reeds, PROP.stones] },
];

const FISH_CORNERS: readonly Corner[] = [
  // the Deep Waters, beyond the legendary ones: the dark floor, rocks and reeds
  { hall: 'museoAbissi', x0: 1, y0: 3, x1: ABYSS_W, y1: 36, floor: tilesOf('Night', 3), props: [PROP.rocks, PROP.reeds, PROP.stones, PROP.rocks] },
  ...LAKE_FISH_CORNERS.map((c) => ({ ...c, x0: c.x0 + ABYSS_W, x1: c.x1 + ABYSS_W })),
];

const INSECT_CORNERS: readonly Corner[] = [
  // by the doorway to the entrance
  { hall: 'museoFarfalle', x0: 1, y0: 19, x1: 27, y1: 36, floor: tilesOf('Lawn', 3), props: [PROP.flowers, PROP.berries, PROP.flowers] },
  { hall: 'museoCavallette', x0: 1, y0: 3, x1: 27, y1: 17, floor: tilesOf('Straw', 2), props: [PROP.hay, PROP.fence, PROP.hay] },
  { hall: 'museoApi', x0: 27, y0: 3, x1: 53, y1: 17, floor: tilesOf('Honey', 1), props: [PROP.lemon, PROP.flowers, PROP.bush] },
  { hall: 'museoAcqua', x0: 27, y0: 19, x1: 53, y1: 36, floor: tilesOf('Wet', 3), props: [PROP.pond, PROP.reeds, PROP.stones] },
  { hall: 'museoColeotteri', x0: 53, y0: 19, x1: 79, y1: 36, floor: tilesOf('Bark', 3), props: [PROP.log, PROP.mushrooms, PROP.bush] },
  // the far corner: the night
  { hall: 'museoNotte', x0: 53, y0: 3, x1: 79, y1: 17, floor: tilesOf('Night', 3), props: [PROP.mushrooms, PROP.stones, PROP.mushrooms] },
  // the farthest: the Minuscoli of the Prato Alto (8/12), on pebbles, among mushrooms and flowers
  { hall: 'museoMinuscoli', x0: HALL_W, y0: 3, x1: INSECT_HALL_W - 1, y1: 36, floor: tilesOf('Pebble', 3), props: [PROP.mushrooms, PROP.flowers, PROP.stones, PROP.mushrooms] },
];

/** how many tiles a drawing reaches up from the bottom of its footprint */
const tall = (c: CaseDef) => Math.ceil(c.hPx / 16);
/** free tiles at least between two cases of a row */
const GAP = 2;

/**
 * The cases of a corner in rows: as many in a row as fit with at least two free tiles between
 * them, the rows as far apart as their drawings are tall (with a walkway in front of each), each
 * row spread evenly across the corner. The legendary insect goes in the middle of the last row.
 */
export function cornerPlacements(corner: Corner, members: readonly string[]): Placement[] {
  const legend = members.find((id) => caseFor(id).open);
  const rest = members.filter((id) => id !== legend);
  const span = corner.x1 - corner.x0;
  const width = (ids: readonly string[]) => ids.reduce((a, id) => a + caseFor(id).w, 0) + GAP * (ids.length + 1);
  const rows: string[][] = [];
  for (const id of rest) {
    const row = rows[rows.length - 1];
    if (row && width([...row, id]) <= span) row.push(id);
    else rows.push([id]);
  }
  if (legend) {
    const last = rows[rows.length - 1];
    if (last && width([...last, legend]) <= span) last.splice(Math.ceil(last.length / 2), 0, legend);
    else rows.push([legend]);
  }
  // the bottom row of each row's footprints, packed: the first row's drawings start at the
  // corner's top, every other row leaves the walkway in front of the row above free...
  const bottoms: number[] = [];
  rows.forEach((ids, k) => {
    const reach = Math.max(...ids.map((id) => tall(caseFor(id))));
    bottoms.push(k === 0 ? corner.y0 + reach - 1 : bottoms[k - 1]! + 1 + reach);
  });
  // ...then the rows move apart to use the whole corner (the last walkway inside it)
  const spare = Math.max(0, corner.y1 - 2 - bottoms[bottoms.length - 1]!);
  const out: Placement[] = [];
  rows.forEach((ids, k) => {
    const bottom = bottoms[k]! + Math.floor((spare * (k + 0.5)) / rows.length);
    const ws = ids.map((id) => caseFor(id).w);
    const gap = (span - ws.reduce((a, b) => a + b, 0)) / ids.length;
    let x = corner.x0 + gap / 2;
    ids.forEach((id, i) => {
      const c = caseFor(id);
      out.push({ sprite: c.sprite, x: Math.round(x), y: bottom - 1, w: c.w, h: 2, exhibit: id, interact: 'vetrina', fixed: true });
      x += ws[i]! + gap;
    });
  });
  return out;
}

function hallRoom(id: RoomId, name: string, corners: readonly Corner[], door: 'left' | 'right', width = HALL_W): RoomDef {
  const placements: Placement[] = [];
  for (const c of corners) {
    const hall = HALLS.find((h) => h.id === c.hall)!;
    placements.push(...cornerPlacements(c, hall.members));
  }
  // the crack home, at the far end of the hall
  placements.push({ sprite: 'gen:antCrack', x: door === 'left' ? width - 3 : 2, y: 2, dy: 4, layer: 'wall', interact: 'fessuraMuseo', fixed: true });
  const doorX = door === 'left' ? 0 : width - 1;
  for (const c of corners) placements.push(...cornerDecor(c, placements, { x: doorX, y: HALL_DOOR_Y }, width));
  return {
    id,
    name,
    width,
    height: HALL_H,
    floor: ['floorWood'],
    areas: corners.map((c) => ({ x0: c.x0, y0: c.y0, x1: c.x1, y1: c.y1, floor: c.floor })),
    doors: [
      {
        x: door === 'left' ? 0 : width - 1,
        y: HALL_DOOR_Y,
        to: MUSEUM_ENTRANCE,
        arrive: door === 'right' ? { x: 1, y: DOOR_Y, facing: 'right' } : { x: W - 2, y: DOOR_Y, facing: 'left' },
      },
    ],
    placements,
  };
}

/** The entrance: the guide ant in the middle, the fish on the left, the insects on the right, the way home at the back. */
function entrance(): RoomDef {
  return {
    id: MUSEUM_ENTRANCE,
    name: 'Museo delle formiche',
    width: W,
    height: H,
    floor: ['floorWood'],
    doors: [
      { x: 0, y: DOOR_Y, to: FISH_HALL, arrive: { x: FISH_HALL_W - 2, y: HALL_DOOR_Y, facing: 'left' } },
      { x: W - 1, y: DOOR_Y, to: INSECT_HALL, arrive: { x: 1, y: HALL_DOOR_Y, facing: 'right' } },
    ],
    placements: [
      { sprite: 'gen:museumArch', x: 7, y: 0, w: 3, layer: 'wall', interact: 'uscitaMuseo', fixed: true, dy: 0 },
      { sprite: 'gen:antGuide', x: 8, y: 6, interact: 'formicaGuida', fixed: true },
      { sprite: 'gen:museumPlant', x: 1, y: 3, w: 2, h: 1, interact: 'piantaMuseo', fixed: true },
      { sprite: 'gen:museumPlant', x: 14, y: 3, w: 2, h: 1, interact: 'piantaMuseo', fixed: true },
      { sprite: 'gen:museumPlaque', x: 2, y: 8, interact: 'cartelloPesci', fixed: true },
      { sprite: 'gen:museumPlaque', x: 14, y: 8, interact: 'cartelloInsetti', fixed: true },
      // velvet ropes either side of the way home
      { sprite: 'gen:museumRope', x: 5, y: 3, w: 2, interact: 'cordone', fixed: true },
      { sprite: 'gen:museumRope', x: 10, y: 3, w: 2, interact: 'cordone', fixed: true },
      // the other ants at work
      { sprite: 'gen:antBrush', x: 4, y: 7, interact: 'formicaMuseo:pennello', fixed: true },
      { sprite: 'gen:antNotebook', x: 12, y: 7, interact: 'formicaMuseo:taccuino', fixed: true },
      { sprite: 'gen:antJar', x: 2, y: 5, interact: 'formicaMuseo:barattolo', fixed: true },
      { sprite: 'gen:antBroom', x: 14, y: 5, interact: 'formicaMuseo:scopa', fixed: true },
      { sprite: 'gen:museumBench', x: 4, y: 4, w: 3, interact: 'panchinaMuseo', fixed: true },
      { sprite: 'gen:museumBench', x: 10, y: 4, w: 3, interact: 'panchinaMuseo', fixed: true },
    ],
  };
}

/**
 * The plaque and the decor of a corner, where they leave everything free: never on the tile in
 * front of a case, never under the drawing of a case, never closing a way through. The plaque by
 * the side she comes from; the props along the edges, as far from each other as they can be.
 */
function cornerDecor(corner: Corner, placed: readonly Placement[], door: { x: number; y: number }, width: number): Placement[] {
  const key = (x: number, y: number) => `${x},${y}`;
  const busy = new Set<string>(); // footprints
  const keep = new Set<string>(); // free, but nothing may stand there: in front of and under the cases
  const fronts: [number, number][] = [];
  for (const p of placed) {
    const w = p.w ?? 1;
    const h = p.h ?? 1;
    if (p.layer === 'wall') {
      // on the back wall (the crack home): the floor in front of it stays free
      for (let x = p.x; x < p.x + w; x++) keep.add(key(x, WALL_ROWS));
      fronts.push([p.x, WALL_ROWS]);
      continue;
    }
    for (let x = p.x; x < p.x + w; x++) for (let y = p.y; y < p.y + h; y++) busy.add(key(x, y));
    if (!p.exhibit) continue;
    const reach = tall(caseFor(p.exhibit));
    for (let x = p.x - 1; x <= p.x + w; x++) {
      for (let y = p.y + h - reach; y < p.y; y++) keep.add(key(x, y));
      keep.add(key(x, p.y + h));
    }
    fronts.push([p.x + Math.floor(w / 2), p.y + h]);
  }
  const free = (x: number, y: number) => x > 0 && x < width - 1 && y >= WALL_ROWS && y < HALL_H - 1 && !busy.has(key(x, y));
  /** every case front and the door still joined together */
  const joined = (): boolean => {
    const seen = new Set([key(door.x, door.y)]);
    const todo = [[door.x, door.y]];
    while (todo.length) {
      const [x, y] = todo.pop()!;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const nx = x! + dx;
        const ny = y! + dy;
        if (seen.has(key(nx, ny)) || !free(nx, ny)) continue;
        seen.add(key(nx, ny));
        todo.push([nx, ny]);
      }
    }
    return fronts.every(([x, y]) => seen.has(key(x, y)));
  };
  const fits = (x: number, w: number, y: number, hPx: number) => {
    if (x < corner.x0 || x + w > corner.x1 || y < corner.y0 || y >= corner.y1) return false;
    const reach = Math.ceil(hPx / 16);
    for (let i = x; i < x + w; i++) {
      if (!free(i, y) || keep.has(key(i, y)) || (i === door.x && y === door.y)) return false;
      for (let k = 1; k < reach; k++) if (busy.has(key(i, y - k)) || keep.has(key(i, y - k))) return false;
    }
    return true;
  };
  const spots = (w: number, hPx: number) => {
    const out: [number, number][] = [];
    for (let y = corner.y0; y < corner.y1; y++) for (let x = corner.x0; x + w <= corner.x1; x++) if (fits(x, w, y, hPx)) out.push([x, y]);
    return out;
  };
  const out: Placement[] = [];
  const take = (x: number, y: number, w: number) => {
    for (let i = x; i < x + w; i++) busy.add(key(i, y));
    if (joined()) return true;
    for (let i = x; i < x + w; i++) busy.delete(key(i, y));
    return false;
  };
  // the plaque: the free tile of the corner nearest to the door she comes in from
  const byDoor = spots(1, 23).sort((a, b) => Math.abs(a[0] - door.x) + Math.abs(a[1] - door.y) - (Math.abs(b[0] - door.x) + Math.abs(b[1] - door.y)));
  const plaque = byDoor.find(([x, y]) => take(x, y, 1));
  if (plaque) out.push({ sprite: 'gen:museumPlaque', x: plaque[0], y: plaque[1], interact: 'targaSala', fixed: true });
  // the props: close to the edges of the corner, far from the other pieces of decor
  const edge = (x: number, w: number, y: number) => Math.min(x - corner.x0, corner.x1 - (x + w), y - corner.y0, corner.y1 - 1 - y);
  for (const prop of corner.props) {
    const far = (x: number, y: number) => Math.min(99, ...out.map((p) => Math.abs(p.x - x) + Math.abs(p.y - y)));
    const ranked = spots(prop.w, prop.hPx).sort((a, b) => far(b[0], b[1]) - 3 * edge(b[0], prop.w, b[1]) - (far(a[0], a[1]) - 3 * edge(a[0], prop.w, a[1])) || a[1] - b[1] || a[0] - b[0]);
    const at = ranked.find(([x, y]) => take(x, y, prop.w));
    if (at) out.push({ sprite: prop.sprite, x: at[0], y: at[1], w: prop.w, interact: 'decorMuseo', fixed: true });
  }
  return out;
}

/** Every room of the museum: the entrance and the two halls. */
export function museumRooms(): RoomDef[] {
  return [entrance(), hallRoom(FISH_HALL, 'Sala dei pesci', FISH_CORNERS, 'right', FISH_HALL_W), hallRoom(INSECT_HALL, 'Sala degli insetti', INSECT_CORNERS, 'left', INSECT_HALL_W)];
}

/** The corners of each hall (the plaques, the tests). */
export const CORNERS: Readonly<Record<string, readonly Corner[]>> = { [FISH_HALL]: FISH_CORNERS, [INSECT_HALL]: INSECT_CORNERS };

export const MUSEUM: readonly RoomDef[] = museumRooms();
export const MUSEUM_ROOMS: readonly RoomId[] = MUSEUM.map((r) => r.id);

/** px of water left free all around a creature in a glass case */
const MARGIN = 2;

/**
 * Where the middle of a creature of that size can go in its case, px from the drawing's top-left
 * corner: from left to right at height y, all of it inside the water (or the glass). Whole pixels
 * for its corner. When it does not fit, left > right (the drawing must be cut smaller).
 */
export function swimBox(c: CaseDef, size: { readonly w: number; readonly h: number }): { left: number; right: number; y: number } {
  const m = c.open ? 0 : MARGIN;
  const { x0, y0, x1, y1 } = c.inside;
  // the corner of the creature on whole pixels, its middle where the corner puts it
  const half = (n: number) => n / 2;
  const left = Math.ceil(x0 + m) + half(size.w);
  const right = Math.floor(x1 - m - size.w) + half(size.w);
  const top = Math.round((y0 + y1) / 2 - half(size.h));
  return { left, right, y: top + half(size.h) };
}

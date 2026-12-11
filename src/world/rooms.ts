import { MUSEUM, MUSEUM_ARRIVE, MUSEUM_ENTRANCE } from './museum';
import { COLONY_ROOM_DEFS } from './colony';
import { LAKE, LAKE_ARRIVE } from './lake';
import { DEEP, DEEP_ARRIVE } from './deep';
import { ISLAND, ISLAND_ARRIVE } from './island';
import { MEADOW, PRATO_ARRIVE } from './meadow';
import type { RoomDef, RoomId } from './types';

/**
 * The house, simplified from the real floor plan. Adjacent on screen the way they are in reality:
 * kitchen (entrance) above the salone's right side, bedroom above its left side,
 * corridor to its left, bathroom below the corridor.
 * Rows 0-2 are the back wall; the floor starts at row 3.
 */

const salone: RoomDef = {
  id: 'salone',
  name: 'Salone',
  width: 17,
  height: 11,
  floor: ['floorCotto0', 'floorCotto1', 'floorCotto2'],
  // no window in the back wall: more room for what she hangs
  windows: [],
  doors: [
    { x: 3, y: 2, to: 'camera', arrive: { x: 5, y: 7, facing: 'up' } },
    { x: 13, y: 2, to: 'cucina', arrive: { x: 8, y: 8, facing: 'up' } },
    { x: 0, y: 4, to: 'corridoio', arrive: { x: 9, y: 4, facing: 'left' } },
  ],
  placements: [
    // on the back wall
    { id: 'sconce', sprite: 'gen:sconce', x: 2, y: 1, layer: 'wall', interact: 'applique', light: { r: 44, cx: 8, cy: 9 } },
    // retired: barer walls at the start (the painting is in the shop); kept for the saves that have them
    { id: 'wallClock', sprite: 'gen:wallClock', x: 4, y: 0, dy: 13, layer: 'wall', interact: 'orologio', retired: true },
    { id: 'painting', sprite: 'gen:painting', x: 7, y: 0, w: 2, dy: 12, layer: 'wall', interact: 'quadro', retired: true },
    { id: 'sconce2', sprite: 'gen:sconce', x: 9, y: 1, layer: 'wall', interact: 'applique', light: { r: 44, cx: 8, cy: 9 } },
    { sprite: 'gen:slidingGlass', x: 10, y: 0, layer: 'wall', interact: 'scorrevole', fixed: true },
    { sprite: 'gen:slidingGlass', x: 11, y: 0, layer: 'wall', interact: 'scorrevole', fixed: true },
    { sprite: 'gen:slidingGlass', x: 12, y: 0, layer: 'wall', interact: 'scorrevole', fixed: true },
    { id: 'wallPlates', sprite: 'gen:wallPlates', x: 14, y: 0, w: 2, dy: 10, layer: 'wall', interact: 'piatti' },
    // on the floor
    { id: 'rug', sprite: 'gen:rug', x: 6, y: 4, w: 6, h: 5, layer: 'floor' },
    { id: 'floorLamp', sprite: 'gen:floorLamp', x: 1, y: 3, interact: 'lampada', light: { r: 60, cx: 8, cy: 6 } },
    { id: 'plantBushySmall', sprite: 'gen:plantBushySmall', x: 4, y: 3, interact: 'pianta' },
    { id: 'snakePlant', sprite: 'gen:snakePlant', x: 14, y: 3, interact: 'pianta' },
    { id: 'cabinet', sprite: 'gen:cabinet', x: 15, y: 3, interact: 'mobile', surface: { dy: -21 } },
    { id: 'coffeeMachine', sprite: 'gen:coffeeMachine', x: 15, y: 3, layer: 'surface', interact: 'caffe' },
    // the armchair comes right after the corridor door, then the sofa
    { id: 'armchairRed', sprite: 'gen:armchairRed', x: 1, y: 6, turn: 1, interact: 'poltrona' },
    { id: 'sofa', sprite: 'gen:sofa', x: 1, y: 7, w: 2, h: 3, turn: 1, interact: 'divano' },
    // table, long side horizontal: two chairs per long side, one at each head (all on the grid)
    { id: 'diningChair', sprite: 'gen:diningChair', x: 8, y: 4, interact: 'sedia' },
    { id: 'diningChair6', sprite: 'gen:diningChair', x: 10, y: 4, interact: 'sedia' },
    { id: 'diningTable', sprite: 'gen:diningTable', x: 8, y: 5, w: 3, h: 2, interact: 'tavolo', surface: { dy: -10 } },
    { id: 'fruitBowl', sprite: 'gen:fruitBowl', x: 9, y: 5, layer: 'surface', interact: 'fruttiera' },
    { id: 'diningChair2', sprite: 'gen:diningChair', x: 7, y: 6, turn: 1, interact: 'sedia' },
    { id: 'diningChair4', sprite: 'gen:diningChair', x: 11, y: 6, turn: 3, interact: 'sedia' },
    { id: 'diningChair3', sprite: 'gen:diningChair', x: 8, y: 7, turn: 2, interact: 'sedia' },
    { id: 'diningChair5', sprite: 'gen:diningChair', x: 10, y: 7, turn: 2, interact: 'sedia' },
    { sprite: 'gen:fireplace', x: 15, y: 7, w: 1, h: 2, interact: 'camino', light: { r: 18, cx: 10, cy: 6 }, fixed: true },
    { id: 'plantBushy', sprite: 'gen:plantBushy', x: 15, y: 9, interact: 'pianta' },
  ],
};

const cucina: RoomDef = {
  id: 'cucina',
  name: 'Cucina',
  width: 11,
  height: 10,
  floor: ['floorCementine'],
  windows: [5],
  doors: [
    { x: 8, y: 9, to: 'salone', arrive: { x: 13, y: 3, facing: 'down' } },
    // the front door: up the stairs to the shared courtyard
    { x: 7, y: 2, to: 'cortile', arrive: { x: 15, y: 9, facing: 'left' } },
  ],
  placements: [
    // back wall: shelf over the counter, front door, coat hook
    { id: 'kitchenShelf', sprite: 'gen:kitchenShelf', x: 2, y: 1, w: 2, dy: -2, layer: 'wall', interact: 'mensola' },
    { sprite: 'gen:frontDoor', x: 7, y: 0, dy: 8, layer: 'wall', interact: 'portaIngresso', fixed: true },
    { id: 'coatHook', sprite: 'gen:coatHook', x: 9, y: 1, dy: -4, layer: 'wall', interact: 'appendiabiti' },
    // L-shaped counter: one generated picture (drawn in front of the back wall, behind the room);
    // the old pieces below stay as invisible blockers with their interactions
    { sprite: 'gen:kitchenCounter', x: 1, y: 3, w: 4, h: 4, solid: false, shadow: false, fixed: true, depthRow: 4, addedLater: true },
    { sprite: 'counterCorner', x: 1, y: 3, interact: 'ripiano', shadow: false, fixed: true, hidden: true },
    { sprite: 'counterJars', x: 2, y: 3, interact: 'ripiano', shadow: false, fixed: true, hidden: true },
    { sprite: 'counterBread', x: 3, y: 3, interact: 'ripiano', shadow: false, fixed: true, hidden: true },
    { sprite: 'counterFruit', x: 4, y: 3, interact: 'ripiano', shadow: false, fixed: true, hidden: true },
    { sprite: 'sideStove', x: 1, y: 4, interact: 'fornelli', shadow: false, fixed: true, hidden: true },
    { sprite: 'sideSink', x: 1, y: 5, interact: 'lavandino', shadow: false, fixed: true, hidden: true },
    { sprite: 'sideEnd', x: 1, y: 6, dy: 12, interact: 'ripiano', fixed: true, hidden: true },
    // long narrow table, a chair on each long side (all on the grid)
    { id: 'kitchenTable', sprite: 'gen:kitchenTable', x: 7, y: 5, w: 3, interact: 'tavolino', surface: { dy: -12 } },
    { id: 'vaseFlowers', sprite: 'gen:vaseFlowers', x: 9, y: 5, layer: 'surface', interact: 'fiori' },
    { id: 'diningChair', sprite: 'gen:diningChair', x: 8, y: 4, interact: 'sedia' },
    { id: 'diningChair2', sprite: 'gen:diningChair', x: 8, y: 6, turn: 2, interact: 'sedia' },
    // ant bait in the corner, just in case
    { sprite: 'gen:antBait', x: 1, y: 7, solid: false, shadow: false, interact: 'formiche', fixed: true },
    // a crack in the skirting board with a faint violet light: the ants' museum is behind it
    { sprite: 'gen:antCrack', x: 6, y: 2, dy: 4, layer: 'wall', interact: 'fessura', fixed: true, addedLater: true },
  ],
};
/** Small, cramped bedroom: double bed on the left, wardrobe on the right standing off the wall
 *  (the gap behind it is her storage nook), just enough room to pass between them. */
const camera: RoomDef = {
  id: 'camera',
  name: 'Camera',
  width: 9,
  height: 9,
  floor: ['floorWood'],
  windows: [5],
  doors: [{ x: 5, y: 8, to: 'salone', arrive: { x: 3, y: 3, facing: 'down' } }],
  placements: [
    { id: 'framedPictures', sprite: 'gen:framedPictures', x: 1, y: 1, w: 2, dy: 1, layer: 'wall', interact: 'quadretti' },
    { id: 'bed', sprite: 'gen:bed', x: 1, y: 3, w: 3, h: 3, interact: 'letto' },
    { id: 'nightstand', sprite: 'gen:nightstand', x: 4, y: 3, interact: 'comodino', surface: { dy: -11 } },
    { id: 'tableLamp', sprite: 'gen:tableLamp', x: 4, y: 3, layer: 'surface', interact: 'lampada', light: { r: 34, cx: 6, cy: 4 } },
    { sprite: 'nook', x: 6, y: 3, w: 2, interact: 'ripostiglio', shadow: false, fixed: true },
    { sprite: 'gen:wardrobe', x: 6, y: 4, w: 2, interact: 'armadio', fixed: true },
    { id: 'bedsideRug', sprite: 'gen:bedsideRug', x: 4, y: 5, w: 2, h: 2, layer: 'floor' },
  ],
};

/** Narrow corridor: cupboards along the wall, the fridge at the far end, bathroom door on the left. */
const corridoio: RoomDef = {
  id: 'corridoio',
  name: 'Corridoio',
  width: 11,
  height: 7,
  floor: ['floorCotto0', 'floorCotto1', 'floorCotto2'],
  doors: [
    { x: 10, y: 4, to: 'salone', arrive: { x: 1, y: 4, facing: 'right' } },
    { x: 8, y: 6, to: 'bagno', arrive: { x: 6, y: 3, facing: 'down' } },
  ],
  placements: [
    { id: 'fridge', sprite: 'gen:fridge', x: 1, y: 3, interact: 'frigo' },
    { id: 'credenza', sprite: 'gen:credenza', x: 3, y: 3, interact: 'credenze', surface: { dy: -9 } },
    { id: 'credenza2', sprite: 'gen:credenza', x: 4, y: 3, interact: 'credenze', surface: { dy: -9 } },
    { id: 'credenza3', sprite: 'gen:credenza', x: 5, y: 3, interact: 'credenze', surface: { dy: -9 } },
    { id: 'credenza4', sprite: 'gen:credenza', x: 6, y: 3, interact: 'credenze', surface: { dy: -9 } },
    { id: 'towelStack', sprite: 'gen:towelStack', x: 3, y: 3, layer: 'surface', interact: 'asciugamani' },
    { id: 'cookingPot', sprite: 'gen:cookingPot', x: 4, y: 3, layer: 'surface', interact: 'pentola' },
    { id: 'towelStack2', sprite: 'gen:towelStack', x: 5, y: 3, layer: 'surface', interact: 'asciugamani' },
    { id: 'smallPlant', sprite: 'gen:smallPlant', x: 6, y: 3, layer: 'surface', interact: 'pianta' },
    { id: 'painting', sprite: 'gen:painting', x: 7, y: 0, w: 2, dy: 10, layer: 'wall', interact: 'quadro', retired: true },
  ],
};

/** Bathroom: sink with mirror, bidet and toilet on the left wall, cabinet in the corner,
 *  shower right in front of the door, towel rail next to it. */
const bagno: RoomDef = {
  id: 'bagno',
  name: 'Bagno',
  width: 9,
  height: 9,
  floor: ['floorBathRamp'],
  doors: [{ x: 6, y: 2, to: 'corridoio', arrive: { x: 8, y: 5, facing: 'up' } }],
  placements: [
    { sprite: 'gen:mirror', x: 2, y: 0, dy: 10, layer: 'wall', interact: 'specchio', fixed: true },
    { sprite: 'gen:towelRack', x: 5, y: 1, dy: -2, layer: 'wall', interact: 'portasciugamani', fixed: true },
    { sprite: 'gen:bathSink', x: 2, y: 3, interact: 'lavandinoBagno', fixed: true },
    { sprite: 'gen:bidet', x: 1, y: 4, interact: 'bidet', fixed: true },
    { sprite: 'gen:toilet', x: 1, y: 6, interact: 'water', fixed: true },
    { id: 'bathCabinet', sprite: 'gen:bathCabinet', x: 3, y: 7, interact: 'mobiletto', surface: { dy: -14 } },
    { id: 'bathBottles', sprite: 'gen:bathBottles', x: 3, y: 7, layer: 'surface', interact: 'boccette' },
    { id: 'bathMat', sprite: 'gen:bathMat', x: 3, y: 4, w: 2, layer: 'floor' },
    { sprite: 'gen:shower', x: 5, y: 5, w: 3, h: 3, interact: 'doccia', fixed: true },
    { sprite: 'gen:antBait', x: 1, y: 7, solid: false, shadow: false, interact: 'formiche', fixed: true },
  ],
};
/**
 * The shared courtyard, one floor up from the flat (the flat is a basement): the climbing hedge
 * along the wall, barbecue and drying rack on the left, the oval table on the right, the gate to
 * the street on the left, and along the bottom the stairs (up to the first floor, down to the kitchen).
 * Parcels are left inside the gate.
 */
/** Where the weekend merchant stands in the garden (game/merchant.ts), facing the gate path. */
export const MERCHANT_SPOT = { x: 7, y: 5 } as const;

const cortile: RoomDef = {
  id: 'cortile',
  name: 'Cortile',
  width: 17,
  height: 11,
  floor: ['floorStone0', 'floorStone1', 'floorStone2'],
  wall: 'hedge',
  wallInteract: 'aiuola',
  doors: [
    // home is down the stairs on the right: the front door is at the bottom of the flight
    { x: 15, y: 10, to: 'cucina', arrive: { x: 7, y: 3, facing: 'down' } },
    { x: 0, y: 6, to: 'esterno', arrive: { x: 1, y: 6, facing: 'right' } },
  ],
  descent: { x0: 10, x1: 15, y: 9 },
  placements: [
    { sprite: 'gen:barbecue', x: 1, y: 3, w: 2, interact: 'barbecue', fixed: true },
    { id: 'dryingRack', sprite: 'gen:dryingRack', x: 4, y: 3, w: 3, interact: 'stendino' },
    // the oval table, long side horizontal, with six chairs: two above, two below, one per end
    { id: 'gardenChairFront', sprite: 'gen:gardenChair', x: 11, y: 3, interact: 'sediaGiardino' },
    { id: 'gardenChairFront2', sprite: 'gen:gardenChair', x: 12, y: 3, interact: 'sediaGiardino' },
    { id: 'ovalTable', sprite: 'gen:ovalTable', x: 10, y: 4, w: 4, h: 2, interact: 'tavoloOvale', surface: { dy: -10 } },
    { id: 'gardenChairRight', sprite: 'gen:gardenChair', x: 9, y: 5, turn: 1, interact: 'sediaGiardino' },
    { id: 'gardenChairLeft', sprite: 'gen:gardenChair', x: 14, y: 5, turn: 3, interact: 'sediaGiardino' },
    { id: 'gardenChairBack', sprite: 'gen:gardenChair', x: 11, y: 6, turn: 2, interact: 'sediaGiardino' },
    { id: 'gardenChairBack2', sprite: 'gen:gardenChair', x: 12, y: 6, turn: 2, interact: 'sediaGiardino' },
    // the stairs along the bottom: up to the first floor on the left, the railing over ours on the right
    { sprite: 'stairsUp', x: 1, y: 8, w: 5, h: 2, interact: 'scalaSu', fixed: true, shadow: false },
    { sprite: 'railing', x: 10, y: 8, w: 6, interact: 'ringhiera', fixed: true, shadow: false },
    { sprite: 'stairsDown', x: 10, y: 9, w: 6, layer: 'floor', fixed: true },
  ],
};

/** Rooms built so far. Doors to missing rooms show a "coming soon" line instead. */
/** The crystal cave (Hall of Fame): reached only through the magic portal in the bedroom. Ten
 *  pedestals, one per trophy (the trophies are drawn by the scene, from what she won). */
/**
 * How high a trophy stands above its pedestal's tile: on the middle of the top face, not on its
 * back edge (the 20 px pedestal's face spans rows 4-8, the golden one's rows 4-6).
 */
export function pedestalDy(gold: boolean): number {
  return gold ? -14 : -13;
}

/** How far to shift a trophy `width` px wide so it stands in the middle of its 16 px pedestal. */
export function pedestalDx(width: number): number {
  return Math.floor((16 - width) / 2);
}

export const HALL_PEDESTALS: readonly { x: number; y: number }[] = [
  { x: 2, y: 5 }, { x: 4, y: 5 }, { x: 10, y: 5 }, { x: 12, y: 5 },
  { x: 2, y: 7 }, { x: 4, y: 7 }, { x: 6, y: 7 }, { x: 8, y: 7 }, { x: 10, y: 7 }, { x: 12, y: 7 },
  // the lake's trophies (added later: the first ten keep their places)
  { x: 6, y: 5 }, { x: 8, y: 5 }, { x: 2, y: 3 }, { x: 12, y: 3 },
  // the ants (10/12)
  { x: 4, y: 3 },
];
export const HALL_ARRIVE = { x: 7, y: 4 } as const;
const grotta: RoomDef = {
  id: 'grotta',
  name: 'Hall of Fame',
  width: 15,
  height: 9,
  floor: ['floorCave0', 'floorCave1', 'floorCave2'],
  wall: 'cave',
  wallInteract: 'grotta',
  // an arch in the right wall: the golden wing, with the hardest trophies
  doors: [{ x: 14, y: 6, to: 'alaOro', arrive: { x: 1, y: 5, facing: 'right' } }],
  placements: [
    { sprite: 'gen:portal0', x: 7, y: 3, w: 2, interact: 'portaleRitorno', fixed: true, light: { r: 34, cx: 16, cy: 20 } },
    { sprite: 'gen:banner', x: 3, y: 0, dy: 4, layer: 'wall', interact: 'stendardo', fixed: true },
    { sprite: 'gen:banner', x: 11, y: 0, dy: 4, layer: 'wall', interact: 'stendardo', fixed: true },
    { sprite: 'gen:crystalBig', x: 1, y: 3, interact: 'cristallo', fixed: true, light: { r: 30, cx: 8, cy: 10 } },
    { sprite: 'gen:crystalBig', x: 13, y: 3, interact: 'cristallo', fixed: true, light: { r: 30, cx: 8, cy: 10 } },
    { sprite: 'gen:brazier', x: 5, y: 3, interact: 'braciere', fixed: true, light: { r: 40, cx: 8, cy: 8 } },
    { sprite: 'gen:brazier', x: 10, y: 3, interact: 'braciere', fixed: true, light: { r: 40, cx: 8, cy: 8 } },
    ...HALL_PEDESTALS.map((p, i) => ({ sprite: 'gen:pedestal' as const, x: p.x, y: p.y, interact: `piedistallo:${i}`, fixed: true, surface: { dy: -16 } })),
  ],
};

/** The golden wing of the Hall of Fame: eight golden pedestals, one per hard trophy. */
export const GOLD_PEDESTALS: readonly { x: number; y: number }[] = [
  { x: 3, y: 4 }, { x: 5, y: 4 }, { x: 7, y: 4 }, { x: 9, y: 4 },
  { x: 3, y: 6 }, { x: 5, y: 6 }, { x: 7, y: 6 }, { x: 9, y: 6 },
  // the lake's hard trophies (added later: the first eight keep their places)
  { x: 11, y: 4 }, { x: 11, y: 6 }, { x: 8, y: 3 },
  // the queen's contest (10/12)
  { x: 4, y: 3 },
];
const alaOro: RoomDef = {
  id: 'alaOro',
  name: "Ala d'oro",
  width: 13,
  height: 9,
  floor: ['floorCave0', 'floorCave1', 'floorCave2'],
  wall: 'cave',
  wallInteract: 'grotta',
  doors: [{ x: 0, y: 5, to: 'grotta', arrive: { x: 13, y: 6, facing: 'left' } }],
  placements: [
    { sprite: 'gen:banner', x: 3, y: 0, dy: 4, layer: 'wall', interact: 'stendardo', fixed: true },
    { sprite: 'gen:banner', x: 9, y: 0, dy: 4, layer: 'wall', interact: 'stendardo', fixed: true },
    { sprite: 'gen:brazier', x: 6, y: 3, interact: 'braciere', fixed: true, light: { r: 44, cx: 8, cy: 8 } },
    { sprite: 'gen:crystalBig', x: 1, y: 3, interact: 'cristallo', fixed: true, light: { r: 30, cx: 8, cy: 10 } },
    { sprite: 'gen:crystalBig', x: 10, y: 3, interact: 'cristallo', fixed: true, light: { r: 30, cx: 8, cy: 10 } },
    { sprite: 'gen:crystalBig', x: 1, y: 7, interact: 'cristallo', fixed: true, light: { r: 30, cx: 8, cy: 10 } },
    ...GOLD_PEDESTALS.map((p, i) => ({ sprite: 'gen:pedestalGold' as const, x: p.x, y: p.y, interact: `piedistalloOro:${i}`, fixed: true, surface: { dy: -16 }, light: { r: 18, cx: 8, cy: 12 } })),
  ],
};

/** The magic lake of the recipe books: reached through the portal that appears in the garden once
 *  every normal recipe is open; one big map (world/lake.ts). */
export { INSECT_SPOTS, LAKE_ARRIVE } from './lake';
const lago = LAKE;
const abissi = DEEP;
/** the Island and the Prato Alto behind its stump (8/12): world/island.ts, world/meadow.ts */
const isola = ISLAND;
const prato = MEADOW;

export const ROOMS: Partial<Record<RoomId, RoomDef>> = {
  salone, cucina, camera, corridoio, bagno, cortile, grotta, alaOro, lago, abissi, isola, prato,
  ...Object.fromEntries(MUSEUM.map((r) => [r.id, r])),
  ...Object.fromEntries(COLONY_ROOM_DEFS.map((r) => [r.id, r])),
};
/** In front of the crack in the kitchen: where she comes back from the museum. */
export const CRACK_SPOT = { room: 'cucina' as RoomId, x: 6, y: 3 } as const;

/** The middle of the kitchen: not in front of a door (one step back and she would be outside). */
export const START = { room: 'cucina' as RoomId, x: 5, y: 6, facing: 'down' as const };

/** Where to start: ?stanza=<id> (for previews) puts her just inside that room, else the kitchen. */
export function startPosition(search: string): { room: RoomId; x: number; y: number; facing: 'up' | 'down' | 'left' | 'right' } {
  const wanted = new URLSearchParams(search).get('stanza') as RoomId | null;
  // the cave has no doors: it starts in front of its portal
  if (wanted === 'grotta') return { room: 'grotta', ...HALL_ARRIVE, facing: 'down' };
  if (wanted === 'lago') return { room: 'lago', ...LAKE_ARRIVE, facing: 'down' };
  // the Deep Waters are crossed by boat only: she starts in it, at the mouth of the canal (?abissi)
  if (wanted === 'abissi' || new URLSearchParams(search).has('abissi')) return { room: 'abissi', ...DEEP_ARRIVE, facing: 'up' };
  // the Island (?isola) and the Prato Alto (?prato): on foot, she landed / came in through the crack
  if (wanted === 'isola' || new URLSearchParams(search).has('isola')) return { room: 'isola', ...ISLAND_ARRIVE, facing: 'up' };
  if (wanted === 'prato' || new URLSearchParams(search).has('prato')) return { room: 'prato', ...PRATO_ARRIVE, facing: 'up' };
  if (wanted === MUSEUM_ENTRANCE) return { room: MUSEUM_ENTRANCE, ...MUSEUM_ARRIVE, facing: 'down' };
  if (wanted && ROOMS[wanted]) {
    for (const r of Object.values(ROOMS)) {
      const door = r?.doors.find((d) => d.to === wanted);
      if (door) return { room: wanted, ...door.arrive };
    }
  }
  return START;
}
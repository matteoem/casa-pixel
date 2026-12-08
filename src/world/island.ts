/**
 * The Island (decided 8/12): a small map at the far end of the Deep Waters (content/island.ts).
 * She lands from the trawler at the little pier to the south; to the north the huge old stump
 * with the crack at its foot: a magic portion eaten there and she is in the Prato Alto
 * (world/meadow.ts). A few trees, rocks, flowers. Back to the trawler at the pier: the Deep Waters.
 */
import { ISLAND_MAP } from '../content/island';
import type { Placement, RoomDef } from './types';

/** where she stands on the pier when she lands, and where she boards again (facing the boat) */
export const ISLAND_ARRIVE = { x: 12, y: 16 } as const;
/** in front of the crack of the stump: where she comes back to from the Prato Alto */
export const STUMP_FRONT = { x: 13, y: 6 } as const;

type Piece = Omit<Placement, 'fixed'>;

const PIECES: readonly Piece[] = [
  // the huge old stump (59 x 56), the crack at its foot in the middle
  { sprite: 'gen:islandStump', x: 11, y: 4, w: 4, h: 2, dx: 2, interact: 'fessuraCeppo' },
  // the landing: a little pier on the water and the trawler moored beside its end
  { sprite: 'gen:lakePier', x: 11, y: 15, w: 2, h: 2, dx: -2, layer: 'floor', bridge: true },
  { sprite: 'gen:boatTrawler', x: 13, y: 16, w: 2, dx: -2, interact: 'barcaIsola', shadow: false },
  // trees, rocks, flowers
  { sprite: 'gen:lakePine', x: 5, y: 6, dx: -8, interact: 'alberoIsola' },
  { sprite: 'gen:shoreOak', x: 19, y: 6, dx: -16, interact: 'alberoIsola' },
  { sprite: 'gen:lakePine', x: 21, y: 9, dx: -8, interact: 'alberoIsola' },
  { sprite: 'gen:shoreBirch', x: 4, y: 9, dx: -8, interact: 'alberoIsola' },
  { sprite: 'gen:lakePine', x: 8, y: 4, dx: -8, interact: 'alberoIsola' },
  { sprite: 'gen:shoreMushrooms', x: 9, y: 6, w: 2, interact: 'funghiIsola' },
  { sprite: 'gen:shoreFlowers', x: 16, y: 9, w: 2, interact: 'fioriIsola' },
  { sprite: 'gen:shoreFlowers', x: 7, y: 10, w: 2, interact: 'fioriIsola' },
  { sprite: 'gen:shoreRocks', x: 5, y: 12, w: 2, interact: 'scoglioIsola' },
  { sprite: 'gen:shoreStones', x: 18, y: 12, w: 2, interact: 'scoglioIsola' },
  { sprite: 'gen:deepRock1', x: 2, y: 13, w: 2, interact: 'scoglioIsola' },
  { sprite: 'gen:deepRock2', x: 22, y: 14, w: 2, interact: 'scoglioIsola' },
];

export const ISLAND: RoomDef = {
  id: 'isola',
  name: 'L’Isola',
  width: ISLAND_MAP[0]!.length,
  height: ISLAND_MAP.length,
  floor: ['floorMeadow0'],
  terrain: ISLAND_MAP,
  palette: 'deep',
  wallInteract: 'acquaIsola',
  water: { x0: 0, y0: 0, x1: ISLAND_MAP[0]!.length, y1: ISLAND_MAP.length },
  waterInteract: 'acquaIsola',
  doors: [],
  placements: PIECES.map((p) => ({ ...p, fixed: true })),
};

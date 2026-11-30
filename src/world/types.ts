import type { FurnitureKey } from '../art/furniture';
import type { TileKey } from '../art/tiles';
import type { Dir } from '../input/input';

export type RoomId = 'cucina' | 'salone' | 'camera' | 'corridoio' | 'bagno' | 'cortile' | 'esterno';

/** Key into the flavour/interaction texts (src/content). */
export type InteractionId = string;

/**
 * Rooms are rectangles of tiles. Rows 0..WALL_ROWS-1 are the back wall (seen from the front),
 * column 0 / width-1 and the last row are the wooden trim around the room. Everything else is floor.
 */
export interface RoomDef {
  readonly id: RoomId;
  readonly name: string;
  readonly width: number; // tiles, max SCREEN_TILES_W
  readonly height: number; // tiles, max SCREEN_TILES_H
  readonly floor: readonly TileKey[]; // variants, picked per tile deterministically
  /** Columns of the back wall that have a small high window. */
  readonly windows?: readonly number[];
  readonly doors: readonly Door[];
  readonly placements: readonly Placement[];
  /** outdoor rooms: a wall with a climbing hedge instead of plaster and baseboard */
  readonly wall?: 'plaster' | 'hedge';
  /** a flight of stairs going down, walked along row y from x0 (top) to x1 (bottom): she sinks and darkens */
  readonly descent?: { readonly x0: number; readonly x1: number; readonly y: number };
  /** what she examines when facing the walls (default: 'muro') */
  readonly wallInteract?: InteractionId;
}

/**
 * A walkable gap in a wall. Stepping on it moves to another room.
 * Back wall doors sit on the last wall row; side doors on column 0 / width-1; bottom doors on the last row.
 */
export interface Door {
  readonly x: number;
  readonly y: number;
  readonly to: RoomId;
  /** Where the player appears in the target room, and which way she faces. */
  readonly arrive: { readonly x: number; readonly y: number; readonly facing: Dir };
}

export interface Placement {
  readonly sprite: FurnitureKey;
  /** Footprint top-left, in tiles. */
  readonly x: number;
  readonly y: number;
  /** Footprint size in tiles (default 1x1). */
  readonly w?: number;
  readonly h?: number;
  /** floor = under everything (rugs); wall = painted on the back wall; object = depth-sorted (default). */
  readonly layer?: 'floor' | 'wall' | 'object';
  /** Blocks movement (default: true for objects, false for floor/wall). */
  readonly solid?: boolean;
  readonly interact?: InteractionId;
  /** Fine pixel offset of the sprite (does not move the footprint). */
  readonly dx?: number;
  readonly dy?: number;
  /** Casts a soft shadow on the floor (default: true for objects). */
  readonly shadow?: boolean;
  /** Warm light source when lamps are on: radius in px, centre relative to the sprite's top-left. */
  readonly light?: { readonly r: number; readonly cx: number; readonly cy: number };
  /** Built into the house (counters, stove, shower, doors…): cannot be moved in the arrange mode. */
  readonly fixed?: boolean;
  /** Colour variant (a ramp swap of the sprite), chosen in the arrange mode. */
  readonly tint?: string;
}

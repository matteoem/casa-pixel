import type { PieceSprite } from '../art/furniture';
import type { TileKey } from '../art/tiles';
import type { Dir } from '../input/input';

export type RoomId = 'cucina' | 'salone' | 'camera' | 'corridoio' | 'bagno' | 'cortile' | 'esterno' | 'grotta' | 'alaOro' | 'lago' | 'abissi' | 'isola' | 'prato' | 'museo' | `museo${string}` | `colonia${string}`;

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
  /** outdoor rooms: a wall with a climbing hedge instead of plaster and baseboard; 'earth': the ants' colony, earth all round (no wooden trim) */
  readonly wall?: 'plaster' | 'hedge' | 'cave' | 'earth';
  /** a flight of stairs going down, walked along row y from x0 (top) to x1 (bottom): she sinks and darkens */
  readonly descent?: { readonly x0: number; readonly x1: number; readonly y: number };
  /** what she examines when facing the walls (default: 'muro') */
  readonly wallInteract?: InteractionId;
  /** a rectangle of water (x1, y1 excluded): not walkable, A facing it is `waterInteract` */
  readonly water?: { readonly x0: number; readonly y0: number; readonly x1: number; readonly y1: number };
  readonly waterInteract?: InteractionId;
  /**
   * An outdoor map with no walls (the lake): one character per tile, rows of `width` characters.
   * 'T' is forest (she cannot go), 'w' and 'r' are water; the other letters are ground of some
   * kind (content/lake.ts). With it the room has no back wall and no frame: the forest closes it.
   */
  readonly terrain?: readonly string[];
  /** how a map's ground is painted (art/lakeGround.ts): the Deep Waters (and the Island) darker, the Prato Alto earth and giant grass */
  readonly palette?: 'deep' | 'prato';
  /** patches of another floor (x1, y1 excluded), the later ones over the earlier: the corners of the museum */
  readonly areas?: readonly { readonly x0: number; readonly y0: number; readonly x1: number; readonly y1: number; readonly floor: readonly TileKey[] }[];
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
  readonly sprite: PieceSprite;
  /** Footprint top-left, in tiles. */
  readonly x: number;
  readonly y: number;
  /** Footprint size in tiles (default 1x1). */
  readonly w?: number;
  readonly h?: number;
  /** floor = under everything (rugs); wall = painted on the back wall; object = depth-sorted (default). */
  readonly layer?: 'floor' | 'wall' | 'object' | 'surface';
  /**
   * No longer in the starting house (new games, a room reset), but kept here for the saves that
   * still have it: its look and place come from this entry. Never delete a default piece: retire it.
   */
  readonly retired?: boolean;
  /** A wall piece that hangs OVER the others (Christmas lights over a picture, a window): only one per stretch. */
  readonly overlay?: boolean;
  /** a floor piece you can walk on over the water (a pier) */
  readonly bridge?: boolean;
  /** a bridge high enough for a boat to pass under it (the lake's, over the canal; not the pier) */
  readonly underpass?: boolean;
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
  /** Which way a piece with views faces at first (see core/home.ts turnsOf). */
  readonly turn?: number;
  /** Stable name of a movable piece in its room: her saved house refers to it (never reuse or rename). */
  readonly id?: string;
  /** Added to the room in a later version: old saves (that counted pieces by position) skip it. */
  readonly addedLater?: boolean;
  /** Not drawn: only blocks and can be examined (the parts of a piece drawn as one picture). */
  readonly hidden?: boolean;
  /** Drawn mirrored (a piece turned the other way). */
  readonly flip?: boolean;
  /** Only with its back to the back wall (bookcase, record player…: they have no side view). */
  readonly againstWall?: boolean;
  /** A top where small things can be put ('surface' pieces): they are drawn dy px from the tile bottom. */
  readonly surface?: { readonly dy: number };
  /** For a 'surface' piece: the bottom row of the furniture it stands on (draw order). */
  readonly depthRow?: number;
  /** Built into the house (counters, stove, shower, doors…): cannot be moved in the arrange mode. */
  readonly fixed?: boolean;
  /** Colour variant (a ramp swap of the sprite), chosen in the arrange mode. */
  readonly tint?: string;
  /** a museum case: the creature it shows (world/museum.ts) */
  readonly exhibit?: string;
}

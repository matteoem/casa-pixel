import type { Grid } from './grid';
import { noise } from './kit';
import { C } from './palette';
import { RAMP } from './ramps';
import { HOME_TILES } from './rooms2';
import { MUSEUM_TILES } from './museumTiles';
import { COLONY_TILES } from './colonyTiles';

/**
 * 16x16 tiles. The back wall is 3 tiles tall (top with trim + cornice, middle, bottom with
 * baseboard). Rooms are framed by a Stardew-like wooden trim over a dark void.
 */

function build(fn: (x: number, y: number) => string): string[] {
  return Array.from({ length: 16 }, (_, y) => Array.from({ length: 16 }, (_x, x) => fn(x, y)).join(''));
}

const g = (fn: (x: number, y: number) => string): Grid => ({ rows: build(fn), map: RAMP });

// ---- floors ---------------------------------------------------------------------

/** Old terracotta tiles (cotto), one per 16px tile: bevel, grout, mottled clay and wear. */
function cotto(seed: number): Grid {
  return g((x, y) => {
    if (x === 15 || y === 15) return 'a';
    if (x === 0 || y === 0) return noise(x, y, seed) < 0.2 ? 'd' : 'f';
    if (x === 14 || y === 14) return 's';
    // soft mottling: low-frequency blobs of lighter / darker clay
    const blob = noise(x >> 2, y >> 2, seed + 7);
    const n = noise(x, y, seed + 3);
    if (n < 0.035) return 's';
    if (n < 0.06) return 'g';
    if (blob < 0.25) return 'f';
    if (blob > 0.85) return 's';
    return 'd';
  });
}

/**
 * Old cement tiles (cementine), one motif per 16px tile: white-blue four-petal flower,
 * corner quarter-circles that join into rings across tiles, soft grout and wear.
 */
const cementine = g((x, y) => {
  if (x === 15 || y === 15) return 'x';
  if (x === 0 || y === 0) return 'b';
  const cx = Math.abs(x - 7.5);
  const cy = Math.abs(y - 7.5);
  const corner = Math.hypot(Math.min(x, 15 - x), Math.min(y, 15 - y));
  const petal = (cx < 1.6 && cy < 5) || (cy < 1.6 && cx < 5);
  const n = noise(x, y, 11);
  if (cx < 1 && cy < 1) return 'M';
  if (petal) return cx + cy > 5 ? 'p' : 'o';
  if (corner > 3.2 && corner < 4.6) return 'p';
  if (Math.abs(cx - cy) < 0.6 && cx > 3 && cx < 6) return 'I';
  return n < 0.04 ? 'c' : n < 0.06 ? 'b' : 'v';
});

const bathTiles: Grid = {
  rows: build((x, y) => {
    if (x % 8 === 0 || y % 8 === 0) return 'g';
    if ((x % 8 === 1 && y % 8 < 4) || (y % 8 === 1 && x % 8 < 4)) return 'w';
    return 'a';
  }),
  map: { a: C.silver, w: C.white, g: C.gray },
};

// ---- room trim ------------------------------------------------------------------

/** Trim colour by distance from the room interior (0 = inner edge). Beyond 6 = void. */
const TRIM = ['#', 'e', 'r', 't', 't', 'r', '#'];
const trimAt = (d: number) => TRIM[d] ?? '%';

/** Corner: a = distance from the vertical inner edge, b = from the horizontal one. Rounded outside. */
const corner = (a: number, b: number) => (a + b >= 11 ? '%' : trimAt(Math.max(a, b)));

const trimLeft = g((x) => trimAt(15 - x));
const trimRight = g((x) => trimAt(x));
const trimBottom = g((_x, y) => trimAt(y));
const trimBottomLeft = g((x, y) => corner(15 - x, y));
const trimBottomRight = g((x, y) => corner(x, y));
const trimTopLeft = g((x, y) => (y > 6 ? trimAt(15 - x) : corner(15 - x, 6 - y)));
const trimTopRight = g((x, y) => (y > 6 ? trimAt(x) : corner(x, 6 - y)));
const voidTile = g(() => '%');

/**
 * Opening in a side wall: the trim ends with caps above and below, the floor runs out into
 * a dark passage. Drawn for a door on the left wall; the right one is mirrored.
 */
function sideDoor(floorAt: (x: number, y: number) => string): Grid {
  return g((x, y) => {
    if (y <= 2 || y >= 13) {
      if (x < 9) return '%';
      if (y === 2 || y === 13) return '#'; // end caps of the trim
      return trimAt(15 - x);
    }
    if (x < 6) return x < 3 ? '%' : 'Q';
    if (x < 9) return 'W';
    return floorAt(x, y);
  });
}

// ---- back wall (3 tiles tall) -----------------------------------------------------

function plaster(x: number, y: number, seed: number): string {
  const n = noise(x, y, seed);
  if (n < 0.025) return 'c';
  if (n < 0.03) return 'x';
  return (x + Math.floor(noise(x, 0, seed) * 3)) % 9 === 0 && noise(x, y >> 2, seed) < 0.5 ? 'c' : 'v';
}

/** Top of the wall: trim, then a moulded cornice, then plaster. */
function wallTopRow(_x: number, y: number): string | null {
  if (y <= 6) return trimAt(6 - y);
  if (y === 7) return 'x';
  if (y === 8) return 'b';
  if (y === 9) return 'c';
  if (y === 10) return 'x';
  return null;
}

const wallTop = g((x, y) => wallTopRow(x, y) ?? plaster(x, y, 1));
const wallMid = g((x, y) => (y === 15 && x % 5 === 2 && noise(x, 9, 4) < 0.3 ? 'c' : plaster(x, y + 16, 2)));

/** Bottom of the wall: plaster, then an old wooden baseboard. */
function baseboard(x: number, y: number): string | null {
  if (y === 9) return 'c';
  if (y === 10) return '#';
  if (y === 11) return 't';
  if (y === 12 || y === 13) return noise(x, y, 6) < 0.1 ? 'r' : 'e';
  if (y === 14) return 'w';
  if (y === 15) return '#';
  return null;
}
const wallBottom = g((x, y) => baseboard(x, y) ?? plaster(x, y + 32, 3));

// ---- doorway in the back wall -----------------------------------------------------

function doorFrame(x: number): string | null {
  if (x === 0 || x === 15) return '#';
  if (x === 1) return 't';
  if (x === 2) return 'e';
  if (x === 13) return 'w';
  if (x === 14) return 'e';
  return null;
}

const doorTop = g((x, y) => {
  if (y <= 6) return trimAt(6 - y);
  if (y === 7) return '#';
  if (y === 8) return 't';
  if (y === 9) return 'e';
  if (y === 10) return '#';
  return doorFrame(x) ?? (y < 13 ? '%' : 'Q');
});
const doorMid = g((x, y) => doorFrame(x) ?? (y < 8 ? 'Q' : 'W'));
const doorBottom = g((x, y) => {
  const f = doorFrame(x);
  if (f) return f;
  if (y < 10) return 'W';
  if (y < 13) return 'E';
  return y === 15 ? 'w' : 'e';
});

// ---- small high window of the semi-basement -------------------------------------

/** Window glass: night or day. */
function glass(x: number, y: number, night: boolean): string {
  const diag = (x + y) % 9;
  if (night) return diag === 0 && y % 3 === 0 ? 'o' : noise(x, y, 8) < 0.02 ? 'l' : y < 3 ? 'u' : 'i';
  return diag === 0 || diag === 1 ? 'B' : y < 4 ? 'I' : 'p';
}

function windowTop(night: boolean): Grid {
  return g((x, y) => {
    const w = wallTopRow(x, y);
    if (w) return w;
    if (y === 11) return x === 0 || x === 15 ? plaster(x, y, 1) : '#';
    if (x === 0 || x === 15) return plaster(x, y, 1);
    if (x === 1 || x === 14) return '#';
    if (x === 2) return 't';
    if (x === 13) return 'w';
    if (y === 12) return x === 7 || x === 8 ? 'e' : 'r';
    if (x === 7 || x === 8) return x === 7 ? 't' : 'w';
    return glass(x, y - 13, night);
  });
}

function windowBottom(night: boolean): Grid {
  return g((x, y) => {
    if (y <= 5) {
      if (x === 0 || x === 15) return plaster(x, y + 16, 2);
      if (x === 1 || x === 14) return '#';
      if (x === 2) return 't';
      if (x === 13) return 'w';
      if (x === 7) return 't';
      if (x === 8) return 'w';
      return glass(x, y + 3, night);
    }
    if (y === 6) return '#';
    if (y === 7) return 'y';
    if (y === 8) return 't';
    if (y === 9) return 'e';
    if (y === 10) return x === 0 || x === 15 ? 'x' : '#';
    if (y === 11) return x > 1 && x < 14 ? 'c' : plaster(x, y + 16, 2);
    return plaster(x, y + 16, 2);
  });
}

/** Opening in the bottom trim: caps left and right, the floor runs out into a dark passage. */
function bottomDoor(floor: Grid): Grid {
  return g((x, y) => {
    if (x <= 2 || x >= 13) {
      if (y > 6) return '%';
      if (x === 2 || x === 13) return '#';
      return trimAt(y);
    }
    if (y > 9) return y > 12 ? '%' : 'Q';
    if (y > 6) return 'W';
    return floor.rows[y]?.[x] ?? 'd';
  });
}

const cottoForDoor = cotto(1);
const bottomDoorCotto = bottomDoor(cottoForDoor);
const bottomDoorCementine = bottomDoor(cementine);
const sideDoorLeft = sideDoor((x, y) => cottoForDoor.rows[y]?.[x] ?? 'd');
const sideDoorRight: Grid = { rows: sideDoorLeft.rows.map((r) => [...r].reverse().join('')), map: RAMP };

// ---- courtyard ------------------------------------------------------------------

/** Light stone slabs: soft grout, a few speckles; one variant split in two half slabs. */
function stone(seed: number, split = false): Grid {
  return g((x, y) => {
    if (x === 15 || y === 15 || (split && x === 7)) return 'x';
    if (x === 0 || y === 0 || (split && x === 8)) return 'b';
    const n = noise(x, y, seed);
    if (n < 0.04) return 'x';
    if (n < 0.09) return 'c';
    return noise(x >> 2, y >> 2, seed + 5) < 0.3 ? 'c' : 'v';
  });
}

/** Courtyard wall: old plaster under a climbing hedge (top), ivy (middle), the flower bed (bottom). */
function leaf(x: number, y: number, seed: number): string {
  const n = noise(x, y, seed);
  return n < 0.12 ? '1' : n < 0.4 ? '3' : n < 0.75 ? '4' : '5';
}
const hedgeTop = g((x, y) => {
  const edge = 13 + Math.round(noise(x, 0, 21) * 2);
  if (y < edge) return leaf(x, y, 22);
  if (y === edge) return '2';
  return noise(x, y, 23) < 0.05 ? 'x' : 'c';
});
/**
 * The hedge spills over the top in clumps, then ivy runners hang down the plaster. `sway`: the
 * same runners in the wind (scenes/ambience.ts), their lower part pushed 1 or 2 pixels to the
 * right: the deeper, the further (`sway` 2 moves the tips by 2, the middle by 1).
 */
function hedgeMidIn(sway: 0 | 1 | 2): Grid {
  return g((x, y) => {
    if (y < 3 + Math.round(noise(x >> 1, 1, 32) * 5)) return leaf(x, y, 33);
    const s = y >= 11 ? sway : y >= 7 ? Math.min(1, sway) : 0;
    const vx = (x - s + 16) % 16;
    const vine = (vx + Math.floor(noise(0, y >> 2, 24) * 3)) % 7 === 0;
    if (vine && noise(vx, y, 25) < 0.8) return noise(vx, y, 26) < 0.5 ? '3' : '4';
    return noise(x, y, 27) < 0.04 ? 'x' : 'c';
  });
}
const hedgeMid = hedgeMidIn(0);
const hedgeBottom = g((x, y) => {
  if (y < 7) return noise(x, y, 28) < 0.06 ? 'x' : 'c';
  if (y === 7) return '#';
  if (y === 8) return 'x'; // the stone edge of the bed
  if (y === 9) return 'z';
  // soil with little plants sprouting
  const sprout = noise(x, 0, 29) < 0.45 && y < 13;
  if (sprout) return leaf(x, y, 30);
  return noise(x, y, 31) < 0.3 ? 'q' : 'w';
});

// ---- the crystal cave (Hall of Fame): violet stone, a few glowing crystals in the rock ----------
const CAVE = { k: '#120c22', x: '#241a3d', c: '#33275a', v: '#423373', b: '#5a4a92', p: '#6fe3ff', m: '#c79bff' };
const cg = (fn: (x: number, y: number) => string): Grid => ({ rows: build(fn), map: CAVE });
function caveFloor(seed: number): Grid {
  return cg((x, y) => {
    if (x === 15 || y === 15) return 'k';
    if (x === 0 || y === 0) return 'b';
    const n = noise(x, y, seed);
    if (n < 0.04) return 'x';
    if (n < 0.012 + 0.04 && noise(x, y, seed + 9) < 0.2) return 'p';
    return noise(x >> 2, y >> 2, seed + 5) < 0.35 ? 'c' : 'v';
  });
}
function rock(x: number, y: number, seed: number): string {
  const n = noise(x >> 1, y >> 1, seed);
  if (noise(x, y, seed + 3) < 0.025) return noise(x, y, seed + 4) < 0.5 ? 'p' : 'm';
  return n < 0.25 ? 'x' : n < 0.7 ? 'c' : 'v';
}
const caveTop = cg((x, y) => (y < 2 ? 'k' : rock(x, y, 41)));
const caveMid = cg((x, y) => rock(x, y + 16, 41));
const caveBottom = cg((x, y) => (y > 12 ? (y === 13 ? 'b' : 'k') : rock(x, y + 32, 41)));

// ---- the magic lake of the recipe books: a dark meadow with glowing flowers, teal water ---------
const LAKE = { k: '#0f2a2a', g: '#24533b', h: '#2e6a45', d: '#1b4030', f: '#bdf3ff', y: '#ffe9a6', w: '#14505e', v: '#1a6573', r: '#3fa3a8', s: '#9fe6e0' };
const lg = (fn: (x: number, y: number) => string): Grid => ({ rows: build(fn), map: LAKE });
function meadow(seed: number): Grid {
  return lg((x, y) => {
    const n = noise(x, y, seed);
    if (n < 0.012) return noise(x, y, seed + 1) < 0.5 ? 'f' : 'y';
    if (n < 0.08) return 'd';
    return noise(x >> 2, y >> 2, seed + 2) < 0.4 ? 'h' : 'g';
  });
}
function water(seed: number, shore = false): Grid {
  return lg((x, y) => {
    if (shore && y < 2) return y === 0 ? 'd' : 's';
    // short horizontal ripples, a few bright glints
    const ripple = noise(x >> 2, y, seed) < 0.12 && noise(x, y, seed + 1) < 0.7;
    if (ripple) return noise(x, y, seed + 2) < 0.15 ? 's' : 'r';
    return noise(x >> 3, y >> 2, seed + 3) < 0.45 ? 'v' : 'w';
  });
}

const stoneForDoor = stone(3);

export const TILES = {
  floorStone0: stoneForDoor,
  floorStone1: stone(8),
  floorStone2: stone(13, true),
  caveTop,
  caveMid,
  caveBottom,
  floorCave0: caveFloor(51),
  floorCave1: caveFloor(52),
  floorCave2: caveFloor(53),
  floorMeadow0: meadow(61),
  floorMeadow1: meadow(62),
  floorMeadow2: meadow(63),
  water0: water(71),
  water1: water(72),
  water2: water(73),
  waterShore: water(74, true),
  hedgeTop,
  hedgeMid,
  hedgeMidWind1: hedgeMidIn(1),
  hedgeMidWind2: hedgeMidIn(2),
  hedgeBottom,
  bottomDoorStone: bottomDoor(stoneForDoor),
  ...HOME_TILES,
  ...MUSEUM_TILES,
  ...COLONY_TILES,
  sideDoorLeft,
  sideDoorRight,
  bottomDoorCotto,
  bottomDoorCementine,
  floorCotto0: cotto(1),
  floorCotto1: cotto(2),
  floorCotto2: cotto(5),
  floorCementine: cementine,
  floorBath: bathTiles,
  trimLeft,
  trimRight,
  trimBottom,
  trimBottomLeft,
  trimBottomRight,
  trimTopLeft,
  trimTopRight,
  void: voidTile,
  wallTop,
  wallMid,
  wallBottom,
  doorTop,
  doorMid,
  doorBottom,
  windowTopNight: windowTop(true),
  windowBottomNight: windowBottom(true),
  windowTopDay: windowTop(false),
  windowBottomDay: windowBottom(false),
} satisfies Record<string, Grid>;

export type TileKey = keyof typeof TILES;

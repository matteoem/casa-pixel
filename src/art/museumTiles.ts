import type { Grid } from './grid';
import { noise } from './kit';

/**
 * The floors of the corners of the ants' museum (world/museum.ts): each group of cases stands on
 * its own floor, so each corner tells what lives there (reference: reference/pacchetti/lago/03-04).
 * Cobbles wrap around the tile edges, so a floor of one variant has no seams.
 */

function build(fn: (x: number, y: number) => string): string[] {
  return Array.from({ length: 16 }, (_, y) => Array.from({ length: 16 }, (_x, x) => fn(x, y)).join(''));
}

/** distance on a 16x16 torus: the tile repeats without a seam */
function wrapDist(ax: number, ay: number, bx: number, by: number): number {
  const dx = Math.min(Math.abs(ax - bx), 16 - Math.abs(ax - bx));
  const dy = Math.min(Math.abs(ay - by), 16 - Math.abs(ay - by));
  return Math.hypot(dx, dy);
}

/**
 * Stones packed together: n stones (cells around random points), dark grout between them, a light
 * top edge and a shade on the bottom of each stone. Colours: g grout, s shade, m mid, l light, h
 * highlight; a few stones in the second colour (S M L).
 */
function cobbles(seed: number, n: number, map: Record<string, string>, ground = 0.0): Grid {
  const pts = Array.from({ length: n }, (_, k) => ({ x: noise(k, 1, seed) * 16, y: noise(k, 2, seed) * 16, alt: noise(k, 3, seed) < 0.3 }));
  const rows = build((x, y) => {
    let best = Infinity;
    let second = Infinity;
    let who = 0;
    pts.forEach((p, k) => {
      const d = wrapDist(x + 0.5, y + 0.5, p.x, p.y);
      if (d < best) {
        second = best;
        best = d;
        who = k;
      } else if (d < second) second = d;
    });
    const edge = second - best;
    if (edge < 1.1 + ground) return 'g';
    const p = pts[who]!;
    const up = wrapDist(x + 0.5, y - 0.5, p.x, p.y) > best; // the stone's top edge catches the light
    const alt = p.alt;
    if (edge < 1.9 + ground && !up) return alt ? 'S' : 's';
    if (edge < 2.2 && up) return 'h';
    if (noise(x, y, seed + 9) < 0.025) return alt ? 'S' : 's';
    return alt ? (noise(x >> 1, y >> 1, seed + 5) < 0.4 ? 'L' : 'M') : noise(x >> 1, y >> 1, seed + 5) < 0.4 ? 'l' : 'm';
  });
  return { rows, map };
}

/** A soft ground with specks: base b, darker d, specks k and K. */
function speckled(seed: number, map: Record<string, string>, specks = 0.05): Grid {
  return {
    rows: build((x, y) => {
      const n = noise(x, y, seed);
      if (n < specks * 0.4) return 'K';
      if (n < specks) return 'k';
      return noise(x >> 2, y >> 1, seed + 2) < 0.35 ? 'd' : 'b';
    }),
    map,
  };
}

// --- the fish hall ---------------------------------------------------------------------

/** little fish: pale river pebbles */
const PEBBLE = { g: '#b5a998', s: '#c4b9aa', m: '#d2c8b9', l: '#dad1c3', h: '#e6ded1', S: '#b3b5b4', M: '#c4c6c3', L: '#ced0cc' };
/** the river: grey-brown river stones */
const RIVER = { g: '#5f564c', s: '#6f665b', m: '#7e7468', l: '#877d71', h: '#968c7f', S: '#686c68', M: '#767a75', L: '#80847e' };
/** the sea floor: warm sand with ripples and tiny shells */
const SAND = { b: '#e3c68d', d: '#d4b277', k: '#c39d61', K: '#f6e7c6' };
/** the soft fish: an old rose rug */
const RUG = { a: '#7c4652', b: '#a35f6c', c: '#c47f89', d: '#dfa6aa', e: '#f0cfc6' };
/** the giants: dark blue flagstones */
const DEEP = { g: '#0e1530', s: '#1a2550', m: '#22305f', l: '#2b3b70', h: '#3b4f8a', S: '#1c2a52', M: '#253463', L: '#2f4078' };

function rug(seed: number): Grid {
  return {
    rows: build((x, y) => {
      // a woven diamond pattern, repeating every 8 px, with a little wear
      const dx = Math.abs((x % 8) - 3.5);
      const dy = Math.abs((y % 8) - 3.5);
      const n = noise(x, y, seed);
      if (n < 0.03) return 'c';
      if (Math.abs(dx + dy - 3.5) < 0.6) return 'e';
      if (dx + dy < 1.6) return 'd';
      return (x + y) % 2 === 0 ? 'b' : noise(x, y, seed + 1) < 0.5 ? 'b' : 'c';
    }),
    map: RUG,
  };
}

function sand(seed: number): Grid {
  return {
    rows: build((x, y) => {
      // wavy ripples left by the water
      const wave = Math.sin((x + noise(0, y >> 2, seed) * 6) * 0.55) * 1.2;
      if (Math.abs(((y + wave) % 6) - 0.5) < 0.5) return 'd';
      const n = noise(x, y, seed + 3);
      if (n < 0.012) return 'K';
      if (n < 0.03) return 'k';
      return 'b';
    }),
    map: SAND,
  };
}

// --- the insect hall --------------------------------------------------------------------

/** butterflies: a flowery lawn */
const LAWN = { b: '#7cb04f', d: '#669a40', k: '#f2a7c3', K: '#fff2a8' };
/** grasshoppers: golden straw */
const STRAW = { b: '#c9b04a', d: '#a8913a', k: '#e8d27a', K: '#7d6a2a' };
/** beetles: dark earth with fallen leaves */
const BARK = { b: '#6b4a32', d: '#563a27', k: '#c0702f', K: '#d9a043' };
/** water insects: wet pebbles */
const WET = { g: '#3f5a5a', s: '#4f6c6a', m: '#5f7d79', l: '#688782', h: '#7a9a93', S: '#4a6668', M: '#577577', L: '#628081' };
/** the night: dark violet stone with tiny stars */
const NIGHT = { g: '#120f24', s: '#1d1838', m: '#262046', l: '#2f2854', h: '#3c3468', S: '#1a1734', M: '#221e40', L: '#2a254e' };
/** bees: honeycomb */
const HONEY = { o: '#8a5a12', b: '#d99a2b', d: '#c0841f', l: '#f2c055' };

function honeycomb(seed: number): Grid {
  // hexagons on a grid of 8 x 8 cells (staggered rows): wraps exactly on 16 px
  return {
    rows: build((x, y) => {
      const row = Math.floor(y / 8);
      const ox = row % 2 ? 4 : 0;
      const cx = (((x + ox) % 8) + 8) % 8;
      const cy = y % 8;
      const ax = Math.abs(cx - 3.5);
      const ay = Math.abs(cy - 3.5);
      if (cy === 7 || ax + ay * 0.5 > 4.2) return 'o';
      if (cy === 0 || (ax + ay * 0.5 > 3.4 && cy < 4)) return 'l';
      return noise(x, y, seed) < 0.06 ? 'l' : ay > 2 ? 'd' : 'b';
    }),
    map: HONEY,
  };
}

function nightStone(seed: number): Grid {
  const base = cobbles(seed, 4, NIGHT, 0.2);
  const rows = base.rows.map((r, y) =>
    r
      .split('')
      .map((ch, x) => (ch !== 'g' && noise(x, y, seed + 40) < 0.02 ? '*' : ch))
      .join(''),
  );
  return { rows, map: { ...NIGHT, '*': '#d9d4ff' } };
}

export const MUSEUM_TILES = {
  floorPebble0: cobbles(101, 6, PEBBLE),
  floorPebble1: cobbles(102, 6, PEBBLE),
  floorPebble2: cobbles(103, 6, PEBBLE),
  floorRiver0: cobbles(111, 4, RIVER),
  floorRiver1: cobbles(112, 4, RIVER),
  floorRiver2: cobbles(113, 4, RIVER),
  floorSand0: sand(121),
  floorSand1: sand(122),
  floorSand2: sand(123),
  floorRug0: rug(131),
  floorDeep0: cobbles(141, 3, DEEP, 0.2),
  floorDeep1: cobbles(142, 3, DEEP, 0.2),
  floorDeep2: cobbles(143, 3, DEEP, 0.2),
  floorLawn0: speckled(151, LAWN, 0.04),
  floorLawn1: speckled(152, LAWN, 0.04),
  floorLawn2: speckled(153, LAWN, 0.04),
  floorStraw0: speckled(161, STRAW, 0.12),
  floorStraw1: speckled(162, STRAW, 0.12),
  floorBark0: speckled(171, BARK, 0.07),
  floorBark1: speckled(172, BARK, 0.07),
  floorBark2: speckled(173, BARK, 0.07),
  floorWet0: cobbles(181, 6, WET),
  floorWet1: cobbles(182, 6, WET),
  floorWet2: cobbles(183, 6, WET),
  floorHoney0: honeycomb(191),
  floorNight0: nightStone(201),
  floorNight1: nightStone(202),
  floorNight2: nightStone(203),
} satisfies Record<string, Grid>;

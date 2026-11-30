import { sketch, type Grid } from './grid';
import { noise } from './kit';
import { RAMP } from './ramps';

/**
 * The shared courtyard (cortile): built-in pieces drawn in code like the rest of the house
 * (stairs, railing, barbecue, drying rack). Free-standing outdoor furniture will come from
 * the generated sheet.
 */

const R = RAMP;

/** Stairs up to the first floor: steps as vertical bands, lighter going up (left). 5x2 tiles. */
const stairsUp = sketch(80, 32, R, (p) => {
  p.rect(0, 0, 80, 32, '#');
  for (let x = 1; x < 79; x++) {
    const step = Math.floor(x / 8);
    const tone = ['b', 'v', 'v', 'c', 'c', 'x', 'x', 'z', 'z', 'z'][9 - step] ?? 'c';
    for (let y = 3; y < 29; y++) p.px(x, y, x % 8 === 0 ? 'z' : x % 8 === 1 ? 'b' : noise(x, y, 4) < 0.05 ? 'x' : tone);
  }
  // low side walls of the flight
  p.rect(1, 1, 78, 2, 'x').rect(1, 29, 78, 2, 'x').rect(1, 0, 78, 1, '#').rect(1, 31, 78, 1, '#');
});

/** The railing between the courtyard and the flight down to the flat. 6x1 tiles. */
const railing = sketch(96, 16, R, (p) => {
  p.rect(0, 9, 96, 2, '7').rect(0, 8, 96, 1, '#').rect(0, 11, 96, 1, '6');
  for (let x = 2; x < 96; x += 12) p.rect(x, 11, 2, 5, '7').px(x, 11, '8').px(x + 2, 12, '6');
  p.rect(0, 15, 96, 1, '#');
});

/**
 * The flight down to the flat, walked left to right: each step darker than the one before
 * (it goes below the courtyard), then the little landing in front of the front door. 6x1 tiles.
 */
const stairsDown = sketch(96, 16, R, (p) => {
  const tones = ['c', 'x', 'z', 'C', 'X', 'Z'];
  for (let x = 0; x < 80; x++) {
    const tone = tones[Math.min(tones.length - 1, Math.floor(x / 14))] ?? 'Z';
    for (let y = 0; y < 16; y++) p.px(x, y, x % 14 === 13 ? '#' : x % 14 === 0 ? 'b' : tone);
  }
  // the landing at the bottom, in the shade
  p.rect(80, 0, 16, 16, 'Z').rect(80, 0, 1, 16, '#');
  for (let x = 82; x < 95; x += 4) p.px(x, 6, 'X').px(x + 2, 11, 'X');
});

/** Built-in brick barbecue with a chimney and a black grill. 2x1 tiles, tall. */
const barbecue = sketch(32, 40, R, (p) => {
  // chimney
  p.rect(10, 0, 12, 16, '#').rect(11, 1, 10, 15, 's');
  for (let y = 2; y < 16; y += 3) for (let x = 11 + ((y / 3) % 2) * 2; x < 21; x += 4) p.rect(x, y, 3, 1, 'a');
  // body
  p.rect(0, 14, 32, 26, '#').rect(1, 15, 30, 24, 's');
  for (let y = 16; y < 39; y += 3) for (let x = 1 + ((Math.floor(y / 3) % 2) * 3); x < 31; x += 6) p.rect(x, y, 5, 2, noise(x, y, 2) < 0.3 ? 'd' : 'f');
  // the fire opening with the grill
  p.rect(5, 20, 22, 11, '#').rect(6, 21, 20, 9, 'Q');
  for (let x = 7; x < 26; x += 3) p.rect(x, 21, 1, 9, 'Z');
  p.rect(6, 24, 20, 1, 'Z');
  // stone top
  p.rect(0, 13, 32, 3, 'x').rect(0, 13, 32, 1, 'b').rect(0, 16, 32, 1, '#');
});

/** Foldable clothes drying rack with towels and a t-shirt. 3x1 tiles. */
const dryingRack = sketch(48, 30, R, (p) => {
  // legs and wires
  for (const x of [2, 45]) p.rect(x, 4, 1, 26, 'Z').px(x, 29, '#');
  for (const y of [4, 8, 12]) p.rect(2, y, 44, 1, 'X');
  // a blue towel, a white t-shirt, a red towel
  p.rect(5, 4, 11, 16, '#').rect(6, 5, 9, 14, 'o').rect(6, 5, 9, 1, 'p').rect(6, 17, 9, 1, 'i');
  p.stamp(18, 4, ['#############', '#bbbbbbbbbbb#', '#bvbbbbbbbbv#', '##bbbbbbbbb##', '.#bbbbbbbbb#.', '.#bbbbbbbbb#.', '.#vbbbbbbbv#.', '.#vvvvvvvvv#.', '.###########.']);
  p.rect(33, 4, 10, 18, '#').rect(34, 5, 8, 16, '9').rect(34, 5, 8, 1, '0').rect(34, 19, 8, 1, '8');
  p.rect(34, 9, 8, 1, 'b').rect(34, 15, 8, 1, 'b');
});

export const COURTYARD = { stairsUp, stairsDown, railing, barbecue, dryingRack } satisfies Record<string, Grid>;

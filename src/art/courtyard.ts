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

/** The railing over the flight down to the flat, and the first steps going down. 6x2 tiles. */
const stairsDown = sketch(96, 32, R, (p) => {
  p.rect(0, 0, 96, 32, '#');
  for (let x = 1; x < 95; x++) {
    const step = Math.floor(x / 8);
    const tone = ['c', 'x', 'x', 'z', 'z', 'Z', 'Z', 'Z', 'Z', 'Z', 'Z', 'Z'][step] ?? 'Z';
    for (let y = 10; y < 31; y++) p.px(x, y, x % 8 === 0 ? 'Z' : x % 8 === 1 ? 'c' : tone);
  }
  // the railing: posts and a handrail, painted dark red like the drawing
  p.rect(0, 2, 96, 2, '7').rect(0, 1, 96, 1, '#').rect(0, 4, 96, 1, '6');
  for (let x = 2; x < 96; x += 12) p.rect(x, 4, 2, 7, '7').px(x, 4, '8');
  p.rect(0, 11, 96, 1, '6');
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

export const COURTYARD = { stairsUp, stairsDown, barbecue, dryingRack } satisfies Record<string, Grid>;

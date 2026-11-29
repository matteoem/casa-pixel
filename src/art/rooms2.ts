import { sketch, type Grid, type Pen } from './grid';
import { box, doily, grain, noise, pillow, roundFrame } from './kit';
import { RAMP, WOOD } from './ramps';

/** Bedroom, corridor and bathroom furniture, in the same detailed style as the salone. */

const R = RAMP;

function legs(p: Pen, xs: readonly number[], y: number, h = 3): void {
  for (const x of xs) p.rect(x, y, 2, h, 'w').rect(x - 1, y, 1, h, '#').rect(x + 2, y, 1, h, '#').rect(x, y + h - 1, 2, 1, '#');
}

// ---- bedroom --------------------------------------------------------------------------

/** Double bed, headboard against the back wall. 3x4 tiles. */
const bed = sketch(48, 70, R, (p) => {
  // headboard
  box(p, 0, 0, 48, 18, 3, WOOD);
  grain(p, 1, 4, 46, 12, 'w', 41, 0.05);
  p.frame(5, 5, 38, 9, 'w').rect(6, 6, 36, 1, 'q');
  // mattress + quilt (cream with little blue flowers)
  roundFrame(p, 1, 14, 46, 50);
  for (let y = 15; y < 63; y++) {
    for (let x = 2; x < 46; x++) {
      const flower = (x % 6 === 2 && y % 6 === 3) || (x % 6 === 5 && y % 6 === 0);
      const shade = x > 41 ? 'n' : y > 58 ? 'n' : 'N';
      p.px(x, y, flower ? (noise(x, y, 3) < 0.5 ? 'p' : 'o') : shade);
    }
  }
  // folded edge of the quilt and the two pillows
  p.rect(2, 28, 44, 2, 'c').rect(2, 30, 44, 1, 'x');
  pillow(p, 4, 15, 18, 11, ['x', 'c', 'v', 'b', 'b']);
  pillow(p, 26, 15, 18, 11, ['x', 'c', 'v', 'b', 'b']);
  // front of the bed frame
  p.rect(1, 63, 46, 4, 'e').rect(1, 63, 46, 1, 'r').frame(0, 62, 48, 6, '#');
  legs(p, [2, 44], 67);
});

/** Bedside table with a little lamp. */
const nightstand = sketch(16, 34, R, (p) => {
  p.stamp(3, 0, ['..######..', '.#NNNNNN#.', '.#NnNNNN#.', '#NnNNNNNN#', '#nnnnnnnn#', '.###OO###.', '....##....', '...#jj#...']);
  box(p, 0, 9, 16, 22, 4, WOOD);
  doily(p, 2, 9, 12, 5);
  p.rect(1, 20, 14, 1, 'q').px(7, 17, 'k').px(8, 17, 'k').px(7, 24, 'k').px(8, 24, 'k');
  legs(p, [1, 13], 31);
});

/** Old wardrobe, two doors (one with a mirror). Stands a little off the wall: the vacuum
 *  cleaner handle peeks out on the left, from the nook behind it. 2 tiles wide. */
const wardrobe = sketch(32, 56, R, (p) => {
  // vacuum handle peeking from behind
  p.rect(0, 6, 2, 20, 'X').rect(0, 6, 1, 20, 'C').rect(0, 4, 4, 3, 'Z').px(0, 26, '#').px(1, 26, '#');
  box(p, 2, 0, 30, 52, 4, WOOD);
  p.rect(3, 1, 28, 2, 'y');
  grain(p, 3, 6, 28, 44, 'w', 51, 0.05);
  p.rect(16, 6, 1, 44, 'q').rect(17, 6, 1, 44, 'r');
  // left door: carved panels; right door: mirror
  p.frame(5, 8, 9, 18, 'w').frame(5, 29, 9, 18, 'w');
  p.rect(19, 8, 10, 38, 'I').frame(18, 7, 12, 40, '#');
  for (let y = 8; y < 46; y++) for (let x = 19; x < 29; x++) if ((x + y) % 9 === 0 || (x + y) % 9 === 1) p.px(x, y, 'B');
  p.px(14, 28, 'k').px(19 - 1, 28, 'k');
  legs(p, [4, 28], 52, 4);
});

/** Little gallery of framed pictures above the bed. */
const framedPictures = sketch(32, 20, R, (p) => {
  p.stamp(1, 2, ['########', '#kjjjjk#', '#jIpppj#', '#jpDFpj#', '#jSDDSj#', '#kjjjjk#', '########']);
  p.stamp(11, 0, ['##########', '#tttttttt#', '#tNNNNNNt#', '#tN8008Nt#', '#tN9009Nt#', '#tNN00NNt#', '#tNNNNNNt#', '#tttttttt#', '##########']);
  p.stamp(23, 4, ['#######', '#rrrrr#', '#rBVBr#', '#ropor#', '#rrrrr#', '#######']);
});

const bedsideRug = sketch(32, 32, R, (p) => {
  p.rect(1, 2, 30, 28, '7');
  roundFrame(p, 0, 1, 32, 30);
  p.frame(3, 4, 26, 24, 'j').frame(5, 6, 22, 20, '9');
  for (let y = 8; y < 24; y += 4) for (let x = 8; x < 25; x += 4) p.px(x, y, 'k');
  for (let x = 2; x < 31; x += 2) p.px(x, 0, 'n').px(x, 31, 'n');
});

const floorWood: Grid = {
  rows: Array.from({ length: 16 }, (_, y) =>
    Array.from({ length: 16 }, (_x, x) => {
      const plank = Math.floor(y / 4);
      const seamX = (plank % 2 === 0 ? 5 : 12) + (plank === 3 ? -3 : 0);
      if (y % 4 === 3) return 'w';
      if (x === seamX) return 'e';
      if (y % 4 === 0) return 't';
      const n = noise(x + plank * 16, y, 61);
      return n < 0.12 ? 'e' : n < 0.18 ? 'y' : 'r';
    }).join(''),
  ),
  map: R,
};

// ---- corridor --------------------------------------------------------------------------

/** Old fridge, rounded corners, chrome handle. */
const fridge = sketch(16, 44, R, (p) => {
  roundFrame(p, 0, 0, 16, 44);
  p.rect(1, 1, 14, 42, 'v');
  p.rect(1, 1, 2, 42, 'b').rect(13, 1, 2, 42, 'c');
  p.rect(1, 15, 14, 1, 'x').rect(1, 16, 14, 1, 'c');
  p.rect(11, 5, 2, 8, 'V').rect(11, 5, 1, 8, 'B').rect(11, 19, 2, 10, 'V').rect(11, 19, 1, 10, 'B');
  // magnets and a note
  p.rect(4, 22, 4, 5, 'N').rect(4, 22, 4, 1, '9').px(5, 24, 'x').px(6, 25, 'x');
  p.px(8, 31, 'o').px(4, 33, 'k');
  p.rect(1, 41, 14, 2, 'x');
});

/** Sideboard in 3/4 view: a deep lit top (things rest ON it, with a contact shadow), two doors. */
function credenza(top: (p: Pen) => void, seed: number): Grid {
  return sketch(16, 30, R, (p) => {
    box(p, 0, 6, 16, 22, 7, WOOD);
    grain(p, 1, 15, 14, 11, 'w', seed, 0.06);
    p.rect(7, 15, 2, 11, 'q');
    p.frame(2, 16, 4, 9, 'w').frame(10, 16, 4, 9, 'w');
    p.px(6, 21, 'k').px(9, 21, 'k');
    legs(p, [1, 13], 28, 2);
    top(p);
  });
}

const credenzaTowels = credenza((p) => {
  p.rect(2, 11, 12, 1, 'e'); // contact shadow on the top
  p.stamp(2, 4, ['##########', '#pppppppp#', '##########', '#99999999#', '##########', '#NNNNNNNN#', '##########']);
}, 71);
const credenzaPot = credenza((p) => {
  p.rect(2, 11, 8, 1, 'e').rect(11, 11, 3, 1, 'e');
  p.stamp(2, 5, ['..####..', '.#XXXX#.', '#XCCCCX#', '#XVVVVX#', '#XCCCCX#', '.######.']);
  p.stamp(11, 7, ['.#.', '#k#', '#j#', '###']);
}, 73);
const credenzaPlant = credenza((p) => {
  p.rect(4, 11, 7, 1, 'e');
  p.stamp(4, 5, ['..#S#..', '.#DFD#.', '#SDGDS#', '.#mMm#.', '.#mmm#.', '..###..']);
}, 75);

// ---- bathroom ---------------------------------------------------------------------------

/** Pedestal sink. */
const bathSink = sketch(16, 30, R, (p) => {
  p.stamp(6, 0, ['.##.', '#VB#', '#XC#', '.##.']);
  roundFrame(p, 0, 4, 16, 9);
  p.rect(1, 5, 14, 7, 'B').rect(3, 6, 10, 4, 'C').rect(4, 7, 8, 2, 'X').px(8, 8, 'Z');
  p.rect(1, 11, 14, 1, 'V');
  p.rect(5, 13, 6, 15, 'V').rect(5, 13, 2, 15, 'B').rect(10, 13, 1, 15, 'C').frame(4, 12, 8, 17, '#');
  p.rect(3, 28, 10, 2, 'C').frame(2, 27, 12, 3, '#');
});

/** Oval mirror with a reflection, hung above the sink. */
const mirror = sketch(16, 20, R, (p) => {
  for (let y = 0; y < 20; y++) {
    for (let x = 0; x < 16; x++) {
      const dx = (x - 7.5) / 7.5;
      const dy = (y - 9.5) / 9.5;
      const d = dx * dx + dy * dy;
      if (d > 1) continue;
      if (d > 0.72) p.px(x, y, d > 0.9 ? '#' : 'k');
      else p.px(x, y, (x + y) % 7 === 0 || (x + y) % 7 === 1 ? 'B' : 'I');
    }
  }
});

/** Toilet, seen from the side, tank against the left wall. */
const toilet = sketch(16, 22, R, (p) => {
  roundFrame(p, 0, 0, 6, 14);
  p.rect(1, 1, 4, 12, 'V').rect(1, 1, 1, 12, 'B').rect(4, 1, 1, 12, 'C').px(2, 3, 'X');
  roundFrame(p, 4, 8, 12, 8);
  p.rect(5, 9, 10, 6, 'B').rect(6, 10, 7, 3, 'C').rect(7, 11, 5, 1, 'X');
  p.rect(6, 16, 6, 5, 'V').rect(6, 16, 2, 5, 'B').frame(5, 15, 8, 7, '#');
});

const bidet = sketch(16, 18, R, (p) => {
  roundFrame(p, 2, 4, 13, 8);
  p.rect(3, 5, 11, 6, 'B').rect(5, 6, 7, 3, 'C').px(8, 7, 'X');
  p.stamp(3, 1, ['##', 'VB', '##']);
  p.rect(6, 12, 6, 5, 'V').rect(6, 12, 2, 5, 'B').frame(5, 11, 8, 7, '#');
});

/** Small bathroom cabinet with soaps, toilet paper and "roba buttata" on top. */
const bathCabinet = sketch(16, 28, R, (p) => {
  box(p, 0, 10, 16, 16, 3, WOOD);
  p.rect(1, 17, 14, 1, 'q').px(7, 21, 'k').px(8, 21, 'k');
  legs(p, [1, 13], 26, 2);
  p.stamp(1, 3, ['.##.', '#pp#', '#pI#', '#pp#', '#pp#', '####']);
  p.stamp(5, 0, ['.#.', '#9#', '#9#', '#8#', '#9#', '#9#', '#8#', '###']);
  p.stamp(9, 4, ['.####', '#BBBB#'.slice(0, 5), '#BXXB', '#BBBB', '.####']);
  p.px(14, 8, 'G').px(13, 8, 'F');
});

/** Glass shower cabin in the corner, 3x3 tiles. */
const shower = sketch(48, 52, R, (p) => {
  // tiled back and shower head
  for (let y = 0; y < 40; y++) for (let x = 1; x < 47; x++) p.px(x, y, x % 8 === 0 || y % 8 === 0 ? 'C' : 'B');
  p.rect(30, 2, 2, 10, 'X').rect(26, 2, 8, 2, 'V').frame(25, 1, 10, 4, '#');
  for (let i = 0; i < 6; i++) p.px(27 + i, 6 + (i % 2) * 2, 'I');
  // tray
  p.rect(1, 40, 46, 8, 'V').rect(1, 40, 46, 2, 'B').rect(4, 42, 40, 4, 'C').px(24, 44, 'Z');
  // glass panels with reflections
  for (let y = 4; y < 46; y++) {
    for (let x = 1; x < 47; x++) {
      if ((x + y) % 14 === 0 || (x + y) % 14 === 1) p.px(x, y, 'b');
    }
  }
  p.rect(0, 0, 1, 52, 'X').rect(47, 0, 1, 52, 'X').rect(0, 46, 48, 2, 'X').rect(23, 4, 1, 42, 'C');
  p.frame(0, 0, 48, 52, '#');
  p.rect(1, 48, 46, 3, 'C').rect(1, 50, 46, 1, 'X');
});

const towelRack = sketch(16, 20, R, (p) => {
  p.rect(1, 2, 14, 2, 'V').rect(1, 2, 14, 1, 'B').px(0, 2, '#').px(15, 2, '#').px(0, 3, '#').px(15, 3, '#');
  p.rect(3, 4, 10, 14, 'p').rect(3, 4, 2, 14, 'I').rect(11, 4, 2, 14, 'o').frame(2, 4, 12, 15, '#');
  for (let y = 7; y < 18; y += 4) p.rect(3, y, 10, 1, 'o');
});

const bathMat = sketch(32, 22, R, (p) => {
  roundFrame(p, 0, 0, 32, 22);
  for (let y = 1; y < 21; y++) for (let x = 1; x < 31; x++) p.px(x, y, noise(x, y, 81) < 0.3 ? 'I' : 'p');
  p.rect(1, 20, 30, 1, 'o');
});

const bathTiles: Grid = {
  rows: Array.from({ length: 16 }, (_, y) =>
    Array.from({ length: 16 }, (_x, x) => {
      if (x % 8 === 7 || y % 8 === 7) return 'C';
      const dark = ((x >> 3) + (y >> 3)) % 2 === 0;
      if (x % 8 === 0 || y % 8 === 0) return 'B';
      return dark ? (noise(x, y, 91) < 0.06 ? 'I' : 'V') : 'B';
    }).join(''),
  ),
  map: R,
};

/** Dark gap behind the wardrobe (mostly hidden by it): her secret storage nook. */
const nook = sketch(32, 16, R, (p) => {
  p.rect(0, 10, 32, 6, 'Q').rect(0, 9, 32, 1, 'W');
});

/** Wooden frame for a bought poster (the 16x16 picture shows through the middle). */
const posterFrame = sketch(20, 20, R, (p) => {
  p.frame(0, 0, 20, 20, '#').frame(1, 1, 18, 18, 't').frame(2, 2, 16, 16, '#');
  p.rect(1, 1, 18, 1, 'y').rect(1, 18, 18, 1, 'e').rect(18, 1, 1, 18, 'e');
});

export const HOME_DECOR = {
  nook,
  posterFrame,
  bed,
  nightstand,
  wardrobe,
  framedPictures,
  bedsideRug,
  fridge,
  credenzaTowels,
  credenzaPot,
  credenzaPlant,
  bathSink,
  mirror,
  toilet,
  bidet,
  bathCabinet,
  shower,
  towelRack,
  bathMat,
} satisfies Record<string, Grid>;

export const HOME_TILES = { floorWood, floorBathRamp: bathTiles } satisfies Record<string, Grid>;

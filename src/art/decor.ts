import { flipX, sketch, type Grid, type Pen } from './grid';
import { box, doily, grain, noise, pillow, roundFrame } from './kit';
import { LEAF, RAMP, VELVET, WINE, WOOD } from './ramps';

/** Detailed furniture for the salone (and shared pieces), drawn with the Casa ramps. */

const R = RAMP;

// ---- (1) coffee cabinet with the capsule machine ------------------------------------

const coffeeCabinet = sketch(16, 34, R, (p) => {
  box(p, 0, 13, 16, 21, 4, WOOD);
  grain(p, 1, 19, 14, 12, 'w', 3, 0.05);
  p.rect(1, 23, 14, 1, 'w').rect(1, 22, 14, 1, 'q'); // drawer line
  p.rect(7, 24, 2, 7, 'q').px(7, 24, '#').px(8, 24, '#');
  p.px(4, 20, 'k').px(11, 20, 'k').px(5, 27, 'k').px(10, 27, 'k');
  doily(p, 2, 13, 12, 5);
  // machine
  p.stamp(3, 0, [
    '.########.',
    '#pIpppXXC#',
    '#Ippp pXX#'.replace(' ', 'p'),
    '#pppppCXX#',
    '#CXXXXXXX#',
    '#XZZZZZZX#',
    '#XZ9ZZZCX#',
    '#XZZZZZZX#',
    '#XZ####ZX#',
    '#XZQQQQZX#',
    '#XZQBBQZX#',
    '#XXQBBQXX#',
    '#XXXXXXXX#',
    '.########.',
  ]);
  // little sugar jar and a spoon
  p.stamp(13, 9, ['###', '#B#', '#V#', '###']);
});

// ---- (2) old six-seat table with doily and fruit bowl --------------------------------

const diningTable = sketch(32, 50, R, (p) => {
  box(p, 0, 0, 32, 46, 36, WOOD);
  for (const x of [8, 16, 24]) p.rect(x, 2, 1, 34, 'e');
  grain(p, 1, 2, 30, 34, 'y', 7, 0.025);
  grain(p, 1, 2, 30, 34, 'e', 9, 0.02);
  grain(p, 1, 38, 30, 5, 'w', 4, 0.08);
  doily(p, 7, 9, 18, 20);
  // fruit bowl
  p.stamp(10, 12, [
    '..##########..',
    '.#CVVVVVVVVC#.',
    '#VkjlkSDkjlkV#',
    '#VjkkDFjkkljV#',
    '#CVkjjlkjkkVC#',
    '.#CCVVVVVVCC#.',
    '..#XCCCCCCX#..',
    '...########...',
  ]);
  // legs
  for (const x of [2, 27]) p.rect(x, 45, 3, 5, 'w').rect(x - 1, 45, 1, 5, '#').rect(x + 3, 45, 1, 5, '#').rect(x, 49, 3, 1, '#').rect(x, 45, 1, 4, 'e');
});

// ---- chairs seen from the side --------------------------------------------------------

const chairLeft = sketch(16, 26, R, (p) => {
  // backrest on the left
  p.frame(1, 0, 5, 22, '#').rect(2, 1, 3, 20, 'e').rect(2, 1, 1, 20, 'r').rect(4, 1, 1, 20, 'w').px(2, 1, 't');
  p.rect(2, 6, 3, 1, 'w').rect(2, 11, 3, 1, 'w');
  // seat
  box(p, 4, 11, 11, 9, 4, WOOD);
  pillow(p, 5, 10, 9, 6, WINE);
  // legs
  p.rect(5, 20, 2, 6, 'w').rect(4, 20, 1, 6, '#').rect(7, 20, 1, 6, '#').rect(5, 25, 2, 1, '#');
  p.rect(12, 20, 2, 6, 'w').rect(11, 20, 1, 6, '#').rect(14, 20, 1, 6, '#').rect(12, 25, 2, 1, '#');
});

// ---- (3) old velvet sofa bed, facing right -------------------------------------------

const sofa = sketch(32, 56, R, (p) => {
  roundFrame(p, 0, 0, 32, 54);
  p.rect(1, 1, 30, 52, '2');
  pillow(p, 10, 11, 21, 16, VELVET);
  pillow(p, 10, 26, 21, 15, VELVET);
  pillow(p, 0, 0, 32, 13, VELVET); // top arm
  pillow(p, 0, 39, 32, 13, VELVET); // bottom arm
  p.rect(1, 51, 30, 2, '1').rect(1, 50, 30, 1, '2');
  roundFrame(p, 0, 39, 32, 15);
  pillow(p, 0, 9, 11, 33, VELVET); // backrest
  p.rect(9, 12, 1, 28, '1');
  doily(p, 2, 18, 6, 10);
  pillow(p, 10, 14, 8, 10, WINE); // throw pillow
  p.px(13, 18, '0').px(14, 19, '0');
  for (const x of [3, 26]) p.rect(x, 53, 3, 3, 'w').rect(x, 55, 3, 1, '#').px(x - 1, 53, '#').px(x + 3, 53, '#');
});

// ---- (4) the comfy armchair ------------------------------------------------------------

const armchair = sketch(16, 30, R, (p) => {
  roundFrame(p, 0, 0, 16, 27);
  p.rect(1, 1, 14, 25, '7');
  pillow(p, 5, 7, 11, 12, WINE);
  pillow(p, 0, 0, 16, 9, WINE);
  pillow(p, 0, 17, 16, 9, WINE);
  p.rect(1, 24, 14, 2, '6');
  roundFrame(p, 0, 17, 16, 10);
  pillow(p, 0, 5, 6, 15, WINE);
  doily(p, 1, 7, 4, 7);
  for (const x of [2, 11]) p.rect(x, 26, 3, 3, 'w').rect(x, 28, 3, 1, '#').px(x - 1, 26, '#').px(x + 3, 26, '#');
});

// ---- old stone fireplace against the right wall --------------------------------------

const fireplace = sketch(16, 46, R, (p) => {
  roundFrame(p, 3, 0, 13, 46);
  for (let y = 1; y < 45; y++) {
    for (let x = 4; x < 15; x++) {
      const row = Math.floor((y - 1) / 5);
      const mortarY = (y - 1) % 5 === 4;
      const mortarX = (x + (row % 2) * 3) % 6 === 0;
      const n = noise(x, y, 21);
      p.px(x, y, mortarY || mortarX ? 'z' : n < 0.15 ? 'c' : n < 0.35 ? 'v' : 'x');
    }
  }
  p.rect(4, 1, 1, 44, 'v');
  // mantel with a candle and a small framed photo
  box(p, 0, 12, 16, 7, 3, WOOD);
  p.stamp(9, 5, ['.N.', '.O.', '.N.', '#N#', '#n#', '###']);
  p.stamp(3, 6, ['#####', '#kpk#', '#oIo#', '#kjk#', '#####']);
  // arched opening, sooty, full of old stuff
  p.rect(2, 22, 9, 22, '%').frame(1, 21, 11, 24, '#');
  p.px(1, 21, '.').px(11, 21, '.').rect(2, 22, 9, 4, 'Q').rect(3, 22, 7, 1, 'W');
  p.stamp(2, 34, ['.##.....', '#nn#..##', '#nN#.#rr#'.slice(0, 8), '#nn##rer', '####rerr', '#ee#####']);
  p.rect(1, 44, 11, 2, 'x').rect(1, 45, 11, 1, '#');
});

// ---- oriental rug -----------------------------------------------------------------------

const rug = sketch(96, 80, R, (p) => {
  p.rect(1, 3, 94, 74, '7');
  roundFrame(p, 0, 2, 96, 76);
  p.frame(3, 5, 90, 70, 'j').frame(5, 7, 86, 66, '6');
  p.rect(6, 8, 84, 64, '8');
  for (let y = 8; y < 72; y++) {
    for (let x = 6; x < 90; x++) {
      const cx = Math.abs(x - 48);
      const cy = Math.abs(y - 40);
      const dia = cx / 2 + cy;
      if (dia > 18 && dia < 20) p.px(x, y, 'j');
      else if (dia <= 18 && dia > 10) p.px(x, y, (x + y) % 4 === 0 ? 'o' : '7');
      else if (dia <= 10 && dia > 8) p.px(x, y, 'k');
      else if (dia <= 8) p.px(x, y, (x + y) % 3 === 0 ? '9' : 'p');
      else if ((x % 12 === 0 && y % 12 === 6) || (x % 12 === 6 && y % 12 === 0)) p.px(x, y, '0');
    }
  }
  for (let x = 2; x < 94; x += 2) p.px(x, 0, 'n').px(x, 1, 'N').px(x, 78, 'N').px(x, 79, 'n');
});

// ---- lighting and plants ---------------------------------------------------------------

const floorLamp = sketch(16, 36, R, (p) => {
  p.stamp(2, 0, [
    '...########...',
    '..#NNNNNNNN#..',
    '..#NnNNNNNN#..',
    '.#NnNNNNNNNN#.',
    '.#NnNNNNNNNN#.',
    '#NnNNNNNNNNNn#',
    '#nnnnnnnnnnnn#',
    '.##OOOOOOOO##.',
    '...########...',
  ]);
  p.rect(7, 9, 2, 22, 'j').rect(7, 9, 1, 22, 'k').rect(6, 9, 1, 22, '#').rect(9, 9, 1, 22, '#');
  p.stamp(3, 30, ['..######..', '.#hjkkjh#.', '#hjjkkjjh#', '.########.']);
});

/** Bushy potted plant: leaves scattered in an ellipse, terracotta pot. */
function bushyPlant(seed: number, h: number): Grid {
  return sketch(16, h, R, (p) => {
    const potY = h - 9;
    const cx = 8;
    const cy = (potY - 1) / 2 + 1;
    for (let i = 0; i < 40; i++) {
      const a = noise(i, 1, seed) * Math.PI * 2;
      const r = Math.sqrt(noise(i, 2, seed));
      const x = Math.round(cx + Math.cos(a) * r * 6.5) - 1;
      const y = Math.round(cy + Math.sin(a) * r * (cy - 1)) - 1;
      leaf(p, x, y, noise(i, 3, seed) < 0.5);
    }
    p.stamp(3, potY, [
      '.########.',
      '#MMMMMMMM#',
      '#mmmmmmmm#',
      '.#MmmmmM#.',
      '.#mmmmmm#.',
      '.#mmmmmm#.',
      '.#mmmmma#.',
      '..######..',
      '..........',
    ]);
  });
}

function leaf(p: Pen, x: number, y: number, flip: boolean): void {
  const shape = flip ? ['.#A#.', '#FGD#', '#DFS#', '.#S#.'] : ['.#A#.', '#DGF#', '#SFD#', '.#S#.'];
  shape.forEach((row, j) => [...row].forEach((ch, i) => ch !== '.' && p.px(x + i, y + j, ch === 'A' ? LEAF[0] : ch)));
}

const snakePlant = sketch(16, 30, R, (p) => {
  const blades = [
    [5, 4, 'D'],
    [7, 1, 'F'],
    [9, 3, 'D'],
    [11, 7, 'F'],
    [3, 9, 'F'],
  ] as const;
  for (const [x, top, ch] of blades) {
    p.rect(x, top, 2, 22 - top, ch).rect(x - 1, top + 1, 1, 21 - top, '#').rect(x + 2, top + 1, 1, 21 - top, '#').px(x, top, '#').px(x + 1, top, '#');
    for (let y = top + 2; y < 21; y += 3) p.px(x + (y % 2), y, 'G');
    p.rect(x + 1, top + 1, 1, 21 - top, 'S');
  }
  p.stamp(3, 21, ['.########.', '#MMMMMMMM#', '#mmmmmmmm#', '.#mmmmmm#.', '.#mmmmmm#.', '.#mmmmma#.', '..######..', '..........', '..........']);
});

// ---- wall decorations (drawn on the back wall) -----------------------------------------

/** Landscape painting in a gilded frame, 2 tiles wide. */
const painting = sketch(32, 24, R, (p) => {
  roundFrame(p, 0, 0, 32, 24);
  p.frame(1, 1, 30, 22, 'k').frame(2, 2, 28, 20, 'j').rect(1, 1, 30, 1, 'l');
  for (let y = 3; y < 21; y++) {
    for (let x = 3; x < 29; x++) {
      const hill = 12 + Math.round(Math.sin(x / 4) * 2);
      const sea = 15;
      let ch = y < 6 ? 'I' : y < 10 ? 'p' : 'I';
      if (y >= sea) ch = (x + y) % 5 === 0 ? 'I' : 'o';
      if (y >= hill && x < 16) ch = y === hill ? 'F' : noise(x, y, 5) < 0.3 ? 'S' : 'D';
      if (x > 22 && y >= 9 && y < sea && x - 22 > sea - y - 3) ch = 'v';
      p.px(x, y, ch);
    }
  }
  p.px(20, 7, 'l').px(21, 7, 'l').px(20, 8, 'l');
});

/** Decorative plates hung on the wall, as in many old southern homes. */
const wallPlates = sketch(32, 16, R, (p) => {
  for (const [x, y, rim] of [[1, 2, 'o'], [12, 0, 'p'], [22, 2, 'o']] as const) {
    p.stamp(x, y, [
      '..#####..',
      '.#BBBBB#.',
      '#BV' + rim + rim + rim + 'VB#',
      '#B' + rim + 'VkV' + rim + 'B#',
      '#B' + rim + 'kjk' + rim + 'B#',
      '#B' + rim + 'VkV' + rim + 'B#',
      '#BV' + rim + rim + rim + 'VC#',
      '.#BCCCC#.'.slice(0, 9),
      '..#####..',
    ]);
  }
});

const wallClock = sketch(16, 16, R, (p) => {
  p.stamp(2, 1, [
    '...####...',
    '..#tttt#..',
    '.#tNNNNt#.',
    '#tNN#NNNw#',
    '#tNN#NNNw#',
    '#tNN##NNw#',
    '#tNNNNNNw#',
    '.#wNNNNw#.',
    '..#wwww#..',
    '...####...',
  ]);
  p.px(6, 13, 'k').px(7, 13, 'j');
});

/** Brass wall sconce with a little fabric shade. Light source. */
const sconce = sketch(16, 16, R, (p) => {
  p.stamp(4, 2, ['..####..', '.#NNNN#.', '.#NnNN#.', '#NnNNNN#', '#nnnnnn#', '.#OOOO#.', '..#jj#..', '..#kj#..', '.##jj##.', '.#hjjh#.', '..####..']);
});

/** The wood-and-glass sliding wall seen from the salone, 3 tiles tall. */
const slidingGlass = sketch(16, 48, R, (p) => {
  p.rect(0, 11, 16, 37, 'e').frame(0, 10, 16, 38, '#');
  p.rect(1, 11, 1, 36, 't').rect(14, 11, 1, 36, 'w');
  p.rect(3, 13, 10, 22, 'c').frame(2, 12, 12, 24, '#');
  for (let y = 13; y < 35; y++) for (let x = 3; x < 13; x++) if ((x + y) % 11 === 0 || (x + y) % 11 === 1) p.px(x, y, 'b');
  p.rect(3, 13, 10, 1, 'x');
  p.rect(7, 13, 2, 22, 'e').rect(7, 13, 1, 22, 't');
  p.frame(3, 38, 10, 7, '#').rect(4, 39, 8, 5, 'r').rect(4, 39, 8, 1, 't');
  p.px(12, 24, 'k').px(12, 25, 'j');
});

export const DECOR = {
  coffeeCabinet,
  diningTable,
  chairLeft,
  chairRight: flipX(chairLeft),
  sofa,
  armchair,
  fireplace,
  rug,
  floorLamp,
  plantBushy: bushyPlant(4, 30),
  plantBushySmall: bushyPlant(9, 22),
  snakePlant,
  painting,
  wallPlates,
  wallClock,
  sconce,
  slidingGlass,
} satisfies Record<string, Grid>;

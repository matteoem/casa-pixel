import { sketch, type Grid, type Pen } from './grid';
import { box, grain, noise, pillow, roundFrame } from './kit';
import { RAMP, WINE, WOOD } from './ramps';

/**
 * Kitchen, real layout: a shelf-counter along the back wall for putting things down,
 * stove and sink along the left wall (an L in the corner), a long narrow table on the right.
 */

const R = RAMP;

/**
 * Grey marble worktop: clearly darker than the white walls so the counter reads as an object,
 * with lighter patches and darker veins.
 */
function marble(p: Pen, x: number, y: number, w: number, h: number, seed: number): void {
  for (let j = y; j < y + h; j++) {
    for (let i = x; i < x + w; i++) {
      const vein = Math.abs(Math.sin((i + j * 0.6) / 3 + noise(i >> 2, j >> 2, seed) * 3)) < 0.09;
      const patch = noise(i >> 1, j >> 1, seed + 2) < 0.18;
      p.px(i, j, vein ? 'z' : patch ? 'c' : noise(i, j, seed) < 0.04 ? 'v' : 'x');
    }
  }
}

/** Cabinet front with one door, for counters seen from the front. */
function cabinetFront(p: Pen, x: number, y: number, w: number, h: number, seed: number): void {
  p.rect(x, y, w, h, 'e');
  grain(p, x, y + 1, w, h - 2, 'w', seed, 0.05);
  p.rect(x, y, w, 1, 'r');
  p.frame(x + 1, y + 2, w - 2, h - 4, 'w').rect(x + 2, y + 3, w - 4, 1, 'q');
  p.px(x + w - 4, y + Math.floor(h / 2), 'k').px(x + w - 4, y + Math.floor(h / 2) + 1, 'j');
  p.rect(x, y + h - 1, w, 1, 'q');
}

// ---- back wall: shelf-counter with things on it -------------------------------------

/** Counter against the back wall, seen from the front. 16x30: worktop, lit edge, tall cabinet. */
function backCounter(items: (p: Pen) => void, seed: number): Grid {
  return sketch(16, 30, R, (p) => {
    p.rect(0, 8, 16, 1, '#');
    marble(p, 0, 9, 16, 6, seed);
    p.rect(0, 15, 16, 1, 'v').rect(0, 16, 16, 1, 'z').rect(0, 17, 16, 1, '#');
    cabinetFront(p, 0, 18, 16, 11, seed);
    p.rect(0, 29, 16, 1, '#');
    p.rect(15, 8, 1, 22, '#');
    items(p);
  });
}

const counterJars = backCounter((p) => {
  p.stamp(1, 2, ['.##.', '#ll#', '#kk#', '#jj#', '#kk#', '#jh#', '.##.'.replace(/\./g, '.')]);
  p.stamp(5, 4, ['.###.', '#BVB#', '#VCV#', '#9C9#', '#VCV#', '.###.']);
  p.stamp(10, 6, ['.####.', '#yttr#', '#rttr#', '.####.']);
  p.rect(10, 6, 6, 1, '#');
}, 3);

const counterFruit = backCounter((p) => {
  p.stamp(1, 7, ['..######..', '.#kjlkjk#.', '#kjkDkljk#', '.########.'].map((r) => r.slice(0, 10)));
  p.stamp(11, 2, ['.##.', '#BB#', '#VV#', '#BB#', '#VC#', '#CC#', '.##.']);
}, 5);

const counterBread = backCounter((p) => {
  p.stamp(1, 4, ['.#######.', '#tyyyyyt#', '#rttttte#', '#rrrrrre#', '.#######.']);
  p.stamp(11, 5, ['..#..', '.#k#.', '#kOk#', '#jkj#', '.###.']);
}, 7);

// ---- left wall: stove, sink, end of the counter --------------------------------------------
//
// Columns of every left-wall piece (left to right):
//   0      wall shadow
//   1..10  grey marble worktop, seen from above
//   11     lit front edge of the worktop
//   12..14 the cabinet's side panel with doors (cheated 3/4, like Stardew does for side furniture)
//   15     outline

const SIDE_TOP_W = 10;

function sideCabinet(p: Pen, h: number, seed: number): void {
  p.rect(0, 0, 1, h, 'z');
  p.rect(11, 0, 1, h, 'v');
  p.rect(12, 0, 3, h, 'e').rect(12, 0, 1, h, 'r').rect(14, 0, 1, h, 'w');
  grain(p, 12, 0, 3, h, 'w', seed, 0.08);
  p.rect(15, 0, 1, h, '#');
}

/** A worktop piece running along the left wall. */
function sideCounter(draw: (p: Pen) => void, seed: number, doorSeamAt?: number): Grid {
  return sketch(16, 16, R, (p) => {
    sideCabinet(p, 16, seed);
    marble(p, 1, 0, SIDE_TOP_W, 16, seed);
    if (doorSeamAt !== undefined) p.rect(12, doorSeamAt, 3, 1, 'q').px(13, doorSeamAt + 3, 'k').px(13, doorSeamAt - 3, 'k');
    draw(p);
  });
}

const sideStove = sideCounter((p) => {
  for (const y of [1, 9]) p.stamp(2, y, ['.#####.', '#ZXXXZ#', '#XZqZX#', '#XqQqX#', '#XZqZX#', '#ZXXXZ#', '.#####.'].slice(0, 7));
  p.px(10, 4, 'Z').px(10, 12, 'Z');
}, 11, 8);

const sideSink = sideCounter((p) => {
  p.stamp(2, 2, ['#########', '#ZXXXXXV#', '#XCCCCCV#', '#XCVVVCV#', '#XCVZVCV#', '#XCCCCCV#', '#XCCCCCV#', '#XCCCCCV#', '#ZVVVVVB#', '#########'].map((r) => r.slice(0, 9)));
  p.stamp(1, 5, ['###', 'VBB', 'CV#', '##.']);
  p.px(4, 13, 'p').px(5, 13, 'I');
}, 13, 8);

/** Corner piece: the back counter's worktop turning down along the left wall. */
const counterCorner = sketch(16, 30, R, (p) => {
  p.rect(0, 8, 16, 1, '#');
  marble(p, 0, 9, 16, 21, 9);
  p.rect(0, 9, 1, 21, 'z');
  // the back counter's lit edge and front, only right of the side worktop
  p.rect(11, 15, 5, 1, 'v').rect(11, 16, 5, 1, 'z').rect(11, 17, 5, 1, '#');
  p.rect(12, 18, 4, 11, 'e').rect(12, 18, 4, 1, 'r');
  p.rect(11, 15, 1, 15, 'v');
  p.rect(15, 8, 1, 22, '#');
  p.stamp(3, 11, ['.###.', '#XCX#', '#CBC#', '.###.']);
});

/** Last piece of the left counter: its front (south) face with a cabinet shows below. */
const sideEnd = sketch(16, 28, R, (p) => {
  sideCabinet(p, 16, 15);
  marble(p, 1, 0, SIDE_TOP_W, 16, 15);
  p.rect(1, 14, 11, 1, 'v').rect(1, 15, 14, 1, 'z').rect(0, 16, 16, 1, '#');
  cabinetFront(p, 0, 17, 15, 10, 17);
  p.rect(15, 16, 1, 12, '#').rect(0, 16, 1, 12, '#').rect(0, 27, 16, 1, '#');
  p.stamp(3, 3, ['..##..', '.#ZZ#.', '#ZXXZ#', '#XCCX#', '#XCCX#', '.####.']);
  p.px(8, 4, 'Z').px(9, 3, 'Z');
});

// ---- wall shelf above the back counter --------------------------------------------------

const kitchenShelf = sketch(32, 18, R, (p) => {
  box(p, 0, 12, 32, 5, 2, WOOD);
  p.stamp(1, 5, ['.##.', '#9N#', '#8N#', '#88#', '#77#', '#77#', '.##.', '....'].map((r) => r));
  p.stamp(6, 3, ['..##..', '.#pp#.', '#pIpo#'.slice(0, 6), '#popp#'.padEnd(6, '#').slice(0, 6), '#oppo#', '#oooo#', '#ioio#', '.####.', '......'].slice(0, 9));
  p.stamp(13, 6, ['.####.', '#BVVB#', '#VkkV#', '#BVVB#', '.####.', '......']);
  p.stamp(20, 1, ['.######.', '#BBBBBB#', '#VooooV#', '#VoIIoV#', '#VooooV#', '#VVVVVV#', '#CCCCCC#', '.######.']);
  p.stamp(28, 4, ['.##', '#Dd', '#SD', '#S#', '.##'].map((r) => r.replace('d', 'F')));
});

// ---- long narrow kitchen table and chairs -------------------------------------------------

const kitchenTable = sketch(24, 50, R, (p) => {
  box(p, 0, 0, 24, 46, 38, WOOD);
  for (const x of [8, 16]) p.rect(x, 2, 1, 36, 'e');
  grain(p, 1, 2, 22, 36, 'y', 21, 0.03);
  // checked placemat and a glass
  for (let y = 22; y < 33; y++) for (let x = 5; x < 19; x++) p.px(x, y, ((x >> 1) + (y >> 1)) % 2 ? '9' : 'N');
  p.frame(4, 21, 16, 13, '7');
  p.stamp(9, 8, ['.###.', '#IBI#', '#pIp#', '#oIo#', '.###.']);
  for (const x of [2, 19]) p.rect(x, 45, 3, 5, 'w').rect(x - 1, 45, 1, 5, '#').rect(x + 3, 45, 1, 5, '#').rect(x, 49, 3, 1, '#');
});

/** Chair seen from behind (the backrest is in front of the seat). */
const chairBack = sketch(16, 28, R, (p) => {
  box(p, 2, 9, 12, 8, 4, WOOD);
  pillow(p, 3, 8, 10, 6, WINE);
  // backrest with two slats
  roundFrame(p, 1, 2, 14, 20);
  p.rect(2, 3, 12, 3, 'r').rect(2, 3, 12, 1, 't');
  p.rect(2, 6, 2, 15, 'e').rect(12, 6, 2, 15, 'e').rect(2, 6, 1, 15, 'r');
  p.rect(6, 6, 1, 13, 'w').rect(9, 6, 1, 13, 'w').rect(5, 6, 1, 13, '#').rect(7, 6, 1, 13, '#').rect(8, 6, 1, 13, '#').rect(10, 6, 1, 13, '#');
  p.rect(4, 6, 1, 15, '#').rect(11, 6, 1, 15, '#');
  p.rect(2, 19, 12, 2, 'e').rect(2, 19, 12, 1, 'r');
  for (const x of [2, 12]) p.rect(x, 22, 2, 6, 'w').rect(x - 1, 22, 1, 6, '#').rect(x + 2, 22, 1, 6, '#').rect(x, 27, 2, 1, '#');
});

/** Chair seen from the front (backrest behind, seat with cushion in front). */
const chairFront = sketch(16, 28, R, (p) => {
  roundFrame(p, 1, 0, 14, 14);
  p.rect(2, 1, 12, 12, 'e').rect(2, 1, 12, 2, 'r').rect(2, 1, 12, 1, 't');
  p.rect(5, 4, 1, 9, '#').rect(10, 4, 1, 9, '#').rect(6, 4, 4, 9, 'w');
  box(p, 1, 12, 14, 9, 5, WOOD);
  pillow(p, 2, 11, 12, 7, WINE);
  for (const x of [2, 12]) p.rect(x, 21, 2, 7, 'w').rect(x - 1, 21, 1, 7, '#').rect(x + 2, 21, 1, 7, '#').rect(x, 27, 2, 1, '#');
});

// ---- front door and the hook with her bag ----------------------------------------------------

const frontDoorDetailed = sketch(16, 40, R, (p) => {
  roundFrame(p, 0, 0, 16, 40);
  p.rect(1, 1, 14, 39, 'e');
  p.rect(1, 1, 1, 39, 't').rect(14, 1, 1, 39, 'w');
  grain(p, 2, 2, 12, 36, 'w', 31, 0.05);
  for (const [y, h] of [[4, 13], [20, 16]] as const) {
    p.frame(3, y, 10, h, 'w').rect(4, y + 1, 8, 1, 'q').rect(4, y + 1, 1, h - 2, 'q');
    p.rect(12, y + 1, 1, h - 2, 'r').rect(4, y + h - 1, 8, 1, 'r');
  }
  p.stamp(11, 18, ['.##', '#kl', '#jk', '.##']);
  p.rect(1, 39, 14, 1, '#');
});

const coatHook = sketch(16, 30, R, (p) => {
  p.rect(1, 2, 14, 3, 'r').rect(1, 2, 14, 1, 't').frame(0, 1, 16, 5, '#');
  p.px(4, 6, 'k').px(11, 6, 'k').px(4, 7, 'j').px(11, 7, 'j');
  // her bag hanging on the left hook, a scarf on the right one
  p.stamp(1, 7, ['..#..', '.#.#.', '#...#', '#####', '#9998', '#9998', '#8887', '#8k87', '#8887', '#7776', '#####'].map((r) => r.replace(/\./g, '.')));
  p.stamp(9, 7, ['.###.', '#NnN#', '#nNn#', '#NnN#', '#nNn#', '.#N#.', '.#n#.', '.#N#.', '..#..']);
});

export const KITCHEN = {
  counterJars,
  counterFruit,
  counterBread,
  counterCorner,
  sideStove,
  sideSink,
  sideEnd,
  kitchenShelf,
  kitchenTable,
  chairBack,
  chairFront,
  frontDoorDetailed,
  coatHook,
} satisfies Record<string, Grid>;

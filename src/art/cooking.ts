import { sketch, type Grid, type Pen } from './grid';
import { noise } from './kit';
import { RAMP } from './ramps';

/**
 * Cooking minigame art: ingredients (16x16, drawn 4x bigger on the cutting board) and the
 * kitchen tools, seen from above / 3/4 like the house. Same palette and dark outlines.
 */
const R = RAMP;

/** Outlined, shaded ellipse: light top-left, dark bottom-right. */
function blob(p: Pen, cx: number, cy: number, rx: number, ry: number, ramp: readonly [string, string, string], seed = 1): void {
  const [dark, mid, light] = ramp;
  for (let y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry + 1); y++) {
    for (let x = Math.floor(cx - rx - 1); x <= Math.ceil(cx + rx + 1); x++) {
      const dx = (x + 0.5 - cx) / rx;
      const dy = (y + 0.5 - cy) / ry;
      const d = dx * dx + dy * dy;
      if (d > 1.18) continue;
      if (d > 0.82) p.px(x, y, '#');
      else if (dx + dy > 0.55) p.px(x, y, dark);
      else if (dx + dy < -0.6 && noise(x, y, seed) < 0.85) p.px(x, y, light);
      else p.px(x, y, mid);
    }
  }
}


/** Outlined tapering capsule from (x0,y0) radius r0 to (x1,y1) radius r1 (carrot, zucchini). */
function capsule(p: Pen, x0: number, y0: number, x1: number, y1: number, r0: number, r1: number, ramp: readonly [string, string, string]): void {
  const [dark, mid, light] = ramp;
  const vx = x1 - x0;
  const vy = y1 - y0;
  const len2 = vx * vx + vy * vy;
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      const t = Math.max(0, Math.min(1, ((px - x0) * vx + (py - y0) * vy) / len2));
      const cx = x0 + vx * t;
      const cy = y0 + vy * t;
      const r = r0 + (r1 - r0) * t;
      const d = Math.hypot(px - cx, py - cy);
      if (d > r + 0.5) continue;
      if (d > r - 0.6) p.px(x, y, '#');
      else {
        const side = ((px - cx) * -vy + (py - cy) * vx) / Math.sqrt(len2);
        p.px(x, y, side > r * 0.35 ? dark : side < -r * 0.35 ? light : mid);
      }
    }
  }
}

const ingredient = (draw: (p: Pen) => void): Grid => sketch(16, 16, R, draw);

const INGREDIENT_ART = {
  tomato: ingredient((p) => {
    blob(p, 8, 9, 6, 5.5, ['8', '9', '0'], 3);
    p.stamp(5, 2, ['..#.#..', '.#D#D#.', '#DFDFD#', '.##D##.']);
    p.px(5, 7, 'L');
  }),
  carrot: ingredient((p) => {
    capsule(p, 3.5, 12.5, 12, 4, 3.2, 1.2, ['e', 'r', 't']);
    p.px(6, 10, 'e').px(9, 7, 'e').px(5, 11, 'e');
    p.stamp(11, 0, ['.#.#.', '#F#F#', '.#D#.']);
  }),
  broccoli: ingredient((p) => {
    p.rect(7, 9, 3, 6, 'F').rect(7, 9, 1, 6, 'G').rect(9, 9, 1, 6, 'D').frame(6, 9, 5, 7, '#');
    blob(p, 5, 6, 3.6, 3.4, ['S', 'D', 'F'], 4);
    blob(p, 11, 6, 3.6, 3.4, ['S', 'D', 'F'], 5);
    blob(p, 8, 4, 3.8, 3.4, ['S', 'D', 'G'], 6);
  }),
  potato: ingredient((p) => {
    // brown, lumpy, with the dark "eyes": not orange (that was too close to the noodles)
    blob(p, 8, 9.5, 6.6, 4.8, ['w', 'e', 'r'], 7);
    p.px(4, 9, 'q').px(5, 8, 'q').px(9, 7, 'q').px(11, 11, 'q').px(7, 12, 'q');
    p.px(5, 7, 't').px(6, 7, 't');
  }),
  springOnion: ingredient((p) => {
    p.rect(2, 7, 9, 3, 'F').rect(2, 7, 9, 1, 'G').rect(2, 9, 9, 1, 'D').frame(1, 6, 10, 5, '#');
    blob(p, 12, 8.5, 2.8, 2.6, ['x', 'b', 'b'], 8);
    p.px(15, 8, '#').px(15, 9, 'c');
  }),
  garlic: ingredient((p) => {
    blob(p, 8, 10, 5.5, 4.5, ['x', 'c', 'b'], 9);
    p.rect(8, 6, 1, 8, 'x').rect(5, 8, 1, 5, 'x').rect(11, 8, 1, 5, 'x');
    p.stamp(7, 2, ['.#.', '#c#', '#c#']);
  }),
  zucchini: ingredient((p) => {
    capsule(p, 3, 12.5, 12.5, 3.5, 2.8, 2.6, ['S', 'D', 'F']);
    p.px(6, 9, 'G').px(9, 6, 'G');
    p.stamp(12, 1, ['.##', '#G#', '##.']);
  }),
  lettuce: ingredient((p) => {
    blob(p, 8, 9, 6.5, 5.5, ['D', 'F', 'G'], 11);
    blob(p, 8, 9, 3.5, 3, ['F', 'G', 'G'], 12);
    p.px(8, 6, 'b').px(8, 7, 'G').px(5, 9, 'D').px(11, 10, 'D');
  }),
  pasta: ingredient((p) => {
    // a blue pasta box with a window showing the penne
    p.stamp(3, 1, ['.########.', '#oppppppo#', '#pIIIIIIp#', '#pyyyyyyp#', '#pyttytyp#', '#pytyytyp#', '#pyyyyyyp#', '#pppppppp#', '#pbbbbbbp#', '#pb9999bp#', '#pbbbbbbp#', '#oooooooo#', '#iiiiiiii#', '.########.']);
  }),
  noodles: ingredient((p) => {
    // a nest of wavy yellow strands, with dark gaps between them
    for (let y = 3; y < 14; y++) {
      for (let x = 2; x < 14; x++) {
        const dx = (x + 0.5 - 8) / 6;
        const dy = (y + 0.5 - 8.5) / 5.5;
        const d = dx * dx + dy * dy;
        if (d > 1.15) continue;
        if (d > 0.85) p.px(x, y, '#');
        else p.px(x, y, (y + Math.round(Math.sin(x * 1.3) * 1.2)) % 3 === 0 ? 'h' : y < 7 ? 'l' : 'k');
      }
    }
  }),
  rice: ingredient((p) => {
    // a blue bowl with a white mound of rice
    p.stamp(1, 3, [
      '....######....',
      '..##bbbbbb##..',
      '.#bbcbbbbcbb#.',
      '#bbbbbcbbbbbb#',
      '##############',
      '#ooIIIIIIIIoo#',
      '#oppppppppppo#',
      '.#oppppppppo#.',
      '..#oooooooo#..',
      '...########...',
    ]);
  }),
  couscous: ingredient((p) => {
    // a burlap sack, open, full of yellow grains
    p.stamp(2, 1, [
      '...######...',
      '..#kjkjkjk#.',
      '.#jkljkljkj#',
      '.##########.',
      '#ttyttyttyt#',
      '#tyttyttytt#',
      '#yttyttyttt#',
      '#ttyttyttyt#',
      '#tyttyttytt#',
      '#yttyttyttt#',
      '#rtttttttrr#',
      '.#rrrrrrrr#.',
      '..########..',
    ]);
  }),
  peanutButter: ingredient((p) => {
    p.stamp(3, 1, ['.########.', '#99999999#', '#88888888#', '##########', '#eettteee#', '#ebbbbbbe#', '#eb0b0bbe#', '#ebbbbbbe#', '#eettteee#', '#eeeeeeee#', '#weeeeeew#', '#wwwwwwww#', '.########.']);
  }),
  soySauce: ingredient((p) => {
    p.stamp(5, 0, ['.####.', '.#99#.', '.#88#.', '.#QQ#.', '#QWWQ#', '#QWWQ#', '#9999#', '#9bb9#', '#9999#', '#QWWQ#', '#QWWQ#', '#QWWQ#', '#QQQQ#', '.####.']);
  }),
  oil: ingredient((p) => {
    p.stamp(5, 0, ['.####.', '.#DD#.', '.#kk#.', '.#kl#.', '#kllk#', '#kllk#', '#kkkk#', '#bDDb#', '#bDbb#', '#kkkk#', '#jkkj#', '#jkkj#', '#jjjj#', '.####.']);
  }),
  water: ingredient((p) => {
    p.stamp(3, 1, ['..######..', '.#BBBBBB#.', '#IIIIIIII###', '#pIIIIIIp#.#', '#ppIIIIpp#.#', '#ppppppppp##', '#poppppop#..', '#ooooooooo#.', '#ooooooooo#.', '#oiiiiiiio#.', '.#########..']);
  }),
  broth: ingredient((p) => {
    // the stock cube: a gold foil wrapper, seen in 3/4
    p.stamp(2, 3, [
      '...########.',
      '..#llllllk##',
      '.#llllllkk#h',
      '############',
      '#kkkkkkkkk#h',
      '#kbbbbbbbk#h',
      '#kb8bb8bbk#h',
      '#kbbbbbbbk#h',
      '#kkkkkkkkk#.',
      '###########.',
    ]);
  }),
  tuna: ingredient((p) => {
    p.stamp(2, 4, ['.##########.', '#VVVVVVVVVV#', '#BVCCCCCCVB#', '#CCCCCCCCCC#', '#oooooooooo#', '#oIpIpIpIIo#', '#oooooooooo#', '#XXXXXXXXXX#', '.##########.']);
  }),
  vegBurger: ingredient((p) => {
    // a patty on a green leaf, flecked with vegetables
    blob(p, 8, 10.5, 7, 3.6, ['S', 'D', 'F'], 21);
    blob(p, 8, 8.5, 5.8, 3.8, ['w', 'e', 'r'], 14);
    for (const [x, y] of [[5, 8], [8, 7], [11, 9], [7, 10], [10, 7]] as const) p.px(x, y, (x + y) % 2 ? 'F' : '0');
  }),
  steak: ingredient((p) => {
    // red meat with a white fat edge and the bone
    blob(p, 8.5, 9, 6.5, 5, ['7', '8', '9'], 15);
    for (let x = 4; x < 14; x++) p.px(x, 13 - Math.round(Math.abs(x - 9) * 0.25), 'L');
    p.rect(6, 6, 2, 5, 'c').frame(5, 5, 4, 7, '#').px(6, 6, 'b');
    p.px(11, 8, '0').px(12, 10, '0');
  }),
} satisfies Record<string, Grid>;

// ---- tools ---------------------------------------------------------------------------------

/** Wooden cutting board, 80x52, seen from above. */
const cuttingBoard = sketch(80, 52, R, (p) => {
  p.rect(1, 1, 78, 48, 't').frame(0, 0, 80, 50, '#');
  for (let y = 2; y < 48; y++) for (let x = 2; x < 78; x++) if (noise(x * 0.3, y, 21) < 0.08) p.px(x, y, 'r');
  p.rect(1, 1, 78, 1, 'y').rect(1, 48, 78, 1, 'r').rect(1, 50, 78, 2, 'e');
  p.rect(70, 6, 5, 3, 'e').frame(69, 5, 7, 5, '#');
});

/** Kitchen knife, blade up-down, 8x30: the handle is at the top. */
const knife = sketch(8, 30, R, (p) => {
  p.rect(2, 0, 4, 10, 'q').rect(2, 0, 1, 10, 'w').frame(1, 0, 6, 11, '#').px(4, 3, 'C').px(4, 7, 'C');
  p.rect(2, 11, 4, 17, 'V').rect(2, 11, 1, 17, 'B').rect(5, 11, 1, 17, 'C').frame(1, 11, 6, 18, '#').px(1, 28, '.').px(2, 29, '#');
});

/** Pot seen from above (3/4): rim, dark inside where the food goes, two handles. 64x44. */
const pot = sketch(64, 44, R, (p) => {
  p.rect(0, 14, 6, 5, 'X').frame(0, 14, 6, 5, '#').rect(58, 14, 6, 5, 'X').frame(58, 14, 6, 5, '#');
  p.rect(5, 18, 54, 22, 'X').rect(5, 18, 54, 3, 'C').rect(5, 37, 54, 3, 'Z').frame(5, 18, 54, 24, '#');
  for (let y = 2; y < 30; y++) {
    for (let x = 4; x < 60; x++) {
      const dx = (x + 0.5 - 32) / 28;
      const dy = (y + 0.5 - 16) / 14;
      const d = dx * dx + dy * dy;
      if (d > 1) continue;
      p.px(x, y, d > 0.82 ? (dy < 0 ? 'V' : 'C') : d > 0.72 ? '#' : 'Z');
    }
  }
});

/** Big mixing bowl from above, 56x36. */
const bowl = sketch(56, 36, R, (p) => {
  for (let y = 0; y < 36; y++) {
    for (let x = 0; x < 56; x++) {
      const dx = (x + 0.5 - 28) / 27;
      const dy = (y + 0.5 - 17) / 16.5;
      const d = dx * dx + dy * dy;
      if (d > 1) continue;
      p.px(x, y, d > 0.9 ? '#' : d > 0.7 ? (dy < 0 ? 'b' : 'c') : dy > 0.2 ? 'x' : 'c');
    }
  }
});

/** Wooden spoon, 10x30. */
const spoon = sketch(10, 30, R, (p) => {
  for (let y = 0; y < 10; y++) for (let x = 0; x < 10; x++) {
    const d = ((x + 0.5 - 5) / 4.6) ** 2 + ((y + 0.5 - 5) / 4.6) ** 2;
    if (d <= 1) p.px(x, y, d > 0.75 ? '#' : x < 4 ? 'y' : 't');
  }
  p.rect(4, 10, 2, 20, 't').rect(4, 10, 1, 20, 'y').frame(3, 10, 4, 20, '#');
});

/** Plate for the finished dish, 56x34 (the food is drawn on top in the recipe colour). */
const plate = sketch(56, 34, R, (p) => {
  for (let y = 0; y < 34; y++) for (let x = 0; x < 56; x++) {
    const dx = (x + 0.5 - 28) / 27.5;
    const dy = (y + 0.5 - 16) / 16;
    const d = dx * dx + dy * dy;
    if (d > 1) continue;
    p.px(x, y, d > 0.9 ? '#' : d > 0.55 ? (dy < -0.1 ? 'b' : 'c') : d > 0.47 ? 'x' : 'v');
  }
  p.rect(10, 32, 36, 1, 'z');
});

/** Gas flame, 16x16, two frames for flicker (orange outside, yellow core). */
const flame = (alt: boolean) =>
  sketch(16, 16, R, (p) => {
    const rows = alt
      ? ['....#.....', '...#O#....', '...#O#..#.', '..#OTO#.#O', '..#OTTO#OT', '.#OTLLTOOT', '.#OLLLLTO#', '#OLLLLLLO#', '#TLLLLLLT#', '.#TTTTTT#.', '..######..']
      : ['.....#....', '....#O#...', '.#..#O#...', '#O.#OTO#..', 'TO#OTTO#..', 'TOOTLLTO#.', '#OTLLLLO#.', '#OLLLLLLO#', '#TLLLLLLT#', '.#TTTTTT#.', '..######..'];
    p.stamp(3, 2, rows.map((r) => r.replaceAll('O', '9').replaceAll('T', 'k').replaceAll('L', 'l')));
    p.rect(1, 13, 14, 2, 'Z').frame(0, 12, 16, 4, '#');
  });

/** A star for the score (filled / empty), 9x9. */
const star = (filled: boolean) =>
  sketch(9, 9, R, (p) => {
    const rows = ['....#....', '...#L#...', '####K####', '#LLKKKKD#', '.#LKKKD#.', '..#KKKD#.', '..#KD#D#.', '.#KD#.#D#', '.###...##'];
    const [L, K, D] = filled ? ['l', 'k', 'j'] : ['c', 'x', 'z'];
    p.stamp(0, 0, rows.map((r) => r.replaceAll('L', L).replaceAll('K', K).replaceAll('D', D)));
  });

export const COOKING_ART = {
  ...Object.fromEntries(Object.entries(INGREDIENT_ART).map(([k, g]) => [`ing:${k}`, g])),
  cuttingBoard,
  knife,
  pot,
  bowl,
  spoon,
  plate,
  flame0: flame(false),
  flame1: flame(true),
  starOn: star(true),
  starOff: star(false),
} as Record<string, Grid>;

export const INGREDIENT_SPRITES = Object.keys(INGREDIENT_ART);

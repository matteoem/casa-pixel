import { sketch, type Grid } from './grid';
import { noise } from './kit';
import { RAMP } from './ramps';

/**
 * Cooking minigame art drawn as data: the kitchen tools whose shape the steps rely on (board,
 * knife, pot, bowl, spoon, flame, stars). Ingredients and dishes are generated sprites
 * (src/art/sprites.ts).
 */
const R = RAMP;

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

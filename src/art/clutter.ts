import { sketch, type Grid } from './grid';
import { noise } from './kit';
import { RAMP } from './ramps';

/**
 * Things that come and go around the house: dirt to clean on "pulire" days, and the ant bait in
 * the corners. All 16x16, drawn on the floor tile they stand on.
 */

const R = RAMP;

/** A muddy stain on the floor (irregular blob, darker rim, a lighter wet spot). */
const dirtStain = sketch(16, 16, R, (p) => {
  const cx = 8;
  const cy = 10;
  for (let y = 4; y < 16; y++) {
    for (let x = 1; x < 15; x++) {
      const dx = (x - cx) / 6.2;
      const dy = (y - cy) / 4.2;
      const r = dx * dx + dy * dy + (noise(x, y, 17) - 0.5) * 0.55;
      if (r < 0.55) p.px(x, y, 'w');
      else if (r < 1) p.px(x, y, noise(x, y, 5) < 0.5 ? 'q' : 'w');
    }
  }
  p.rect(5, 8, 3, 1, 'e').px(6, 9, 'e').px(10, 11, 'e');
  // a couple of drops around it
  p.px(2, 6, 'w').px(13, 7, 'q').px(14, 13, 'w');
});

/** Knotted rubbish bag waiting to be taken out. */
const trashBag = sketch(16, 16, R, (p) => {
  p.stamp(2, 1, [
    '.....##.....',
    '....#kl#....',
    '.....##.....',
    '....#XC#....',
    '...#XXCC#...',
    '..#ZXXXCC#..',
    '.#ZZXXXXCV#.',
    '#ZZZXXXXCCV#',
    '#ZZZXXXXXCC#',
    '#ZZZZXXXXXC#',
    '#ZZZZXXXXXC#',
    '.#ZZZZXXXX#.',
    '..########..',
  ]);
  // shine and a fold
  p.px(9, 7, 'B').px(10, 8, 'V').rect(5, 9, 1, 3, 'Z');
});

/** A delivery parcel: cardboard box with brown tape, waiting to be opened. */
const parcel = sketch(16, 16, R, (p) => {
  p.stamp(1, 3, [
    '..############',
    '.#gggggfgggg#.',
    '#ggggggfggggg#',
    '##############',
    '#ffffffefffff#',
    '#ffffffefffff#',
    '#ddffffeffffd#',
    '#ddffffefffdd#',
    '#ddddffeffddd#',
    '#ddddddeddddd#',
    '#ssddddedddss#',
    '.############.',
  ]);
  // a white label
  p.rect(9, 9, 3, 2, 'v').px(9, 9, 'b');
});

/** Ant bait: a little round trap tucked in the corner. */
const antBait = sketch(16, 16, R, (p) => {
  p.stamp(9, 9, [
    '.####.',
    '#CVVC#',
    '#XZZX#',
    '#XZZX#',
    '.####.',
  ]);
  p.px(11, 11, 'k');
});

export const CLUTTER = { dirtStain, trashBag, antBait, parcel } satisfies Record<string, Grid>;

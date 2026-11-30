import { CLUTTER } from './clutter';
import { DECOR } from './decor';
import type { Grid } from './grid';
import { KITCHEN } from './kitchen';
import { HOME_DECOR } from './rooms2';
import { COURTYARD } from './courtyard';

/**
 * All furniture sprites, 3/4 top-down view. A sprite is drawn bottom-aligned on its footprint,
 * so tall pieces against the back wall overlap the wall above them.
 */
export const FURNITURE = {
  ...DECOR,
  ...KITCHEN,
  ...HOME_DECOR,
  ...CLUTTER,
  ...COURTYARD,
} satisfies Record<string, Grid>;

export type FurnitureKey = keyof typeof FURNITURE;

/**
 * Any piece of furniture: drawn in code (a FurnitureKey) or generated and cut from a sheet
 * ('gen:<name>', the PNG in src/assets/sprites/furniture/).
 */
export type PieceSprite = FurnitureKey | `gen:${string}`;

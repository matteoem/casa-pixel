import type { FurnitureKey } from './furniture';
import type { Grid } from './grid';

/**
 * Colour variants of the fabrics (sofa, armchair, cushions, rugs, sheets): every material ramp
 * has 5 tones dark -> light, so recolouring is just swapping one ramp's letters for another's.
 * No new sprites. The names are what she sees in the shop.
 */
export const TINTS = {
  verde: { name: 'Verde bosco', ramp: '12345' },
  vino: { name: 'Rosso vino', ramp: '67890' },
  blu: { name: 'Blu', ramp: 'uiopI' },
  salvia: { name: 'Verde salvia', ramp: 'ASDFG' },
  terracotta: { name: 'Terracotta', ramp: 'asdfg' },
  crema: { name: 'Crema', ramp: 'zxcvb' },
  grigio: { name: 'Grigio', ramp: 'ZXCVB' },
} as const;

export type TintId = keyof typeof TINTS;

/** The pieces whose fabric can change colour, and the tint they are drawn in. */
export const TINTABLE: Partial<Record<FurnitureKey | `gen:${string}`, TintId>> = {
  // generated pieces (recoloured by hue, see pngTint.ts)
  'gen:sofa': 'verde',
  'gen:armchairRed': 'vino',
  'gen:diningChair': 'vino',
  // drawn in code (ramp swap)
  sofa: 'verde',
  rug: 'vino',
  bedsideRug: 'vino',
  bathMat: 'blu',
  // the bed's quilt uses the 2-tone cream ramp: not tintable until it gets a 5-tone fabric
};

/** The fabric colour a piece is drawn in, if it can change colour. */
export function tintOf(sprite: string): TintId | undefined {
  return (TINTABLE as Record<string, TintId | undefined>)[sprite.split('@')[0] ?? sprite];
}

export function isTint(id: string): id is TintId {
  return id in TINTS;
}

/** The grid redrawn in another fabric colour (the piece's own colour if it is not tintable). */
export function tintGrid(sprite: FurnitureKey, grid: Grid, tint: TintId): Grid {
  const from = tintOf(sprite);
  if (!from || from === tint) return grid;
  const src = TINTS[from].ramp;
  const dst = TINTS[tint].ramp;
  const swap = new Map([...src].map((c, i) => [c, dst[i] as string]));
  return { ...grid, rows: grid.rows.map((row) => [...row].map((c) => swap.get(c) ?? c).join('')) };
}

/**
 * Her fishing poses (src/assets/player-rod.png, cut by tools/cut_rod.py): four 32x32 cells of her
 * back view with the rod, her feet where the walk has them. The fishing line starts at the tip of
 * the rod, found in the picture itself so a new sheet needs no new numbers.
 */
export const ROD_CELL = 32;
export const ROD_POSES = { ready: 0, windUp: 1, cast: 2, reel: 3 } as const;
export type RodPose = keyof typeof ROD_POSES;

/** The rod is held on her right: its tip is the highest pixel right of this column of a cell. */
const ROD_SIDE_X = 20;

/** The tip of the rod in pose `k` (cell coordinates), or null when nothing is right of her. */
export function rodTip(pixels: Uint8ClampedArray, width: number, k: number): { x: number; y: number } | null {
  const height = pixels.length / 4 / width;
  for (let y = 0; y < height; y++) {
    for (let x = ROD_SIDE_X; x < ROD_CELL; x++) {
      if (pixels[(y * width + k * ROD_CELL + x) * 4 + 3]! > 0) return { x, y };
    }
  }
  return null;
}

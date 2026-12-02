/**
 * Her "breath out" pose, made from a standing pose instead of drawn: head and shoulders sink by
 * one pixel while the waist and the legs stay where they are, so her feet never leave the ground
 * (Art Bible §7, small signs of life). Works on the RGBA pixels of one frame.
 */

/** The last row that sinks: below it (waist, legs) nothing moves. The same in every direction. */
export const SHOULDER_ROW = 14;

export function breathOut(pixels: Uint8ClampedArray, width: number, height: number, lastRow = SHOULDER_ROW): Uint8ClampedArray<ArrayBuffer> {
  const out = new Uint8ClampedArray(pixels);
  const row = width * 4;
  const rows = Math.min(lastRow, height - 2);
  // rows 0..lastRow move down by one (they cover row lastRow + 1); row 0 is left empty
  out.copyWithin(row, 0, (rows + 1) * row);
  out.fill(0, 0, row);
  return out;
}

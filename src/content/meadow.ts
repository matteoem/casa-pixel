/**
 * The Prato Alto (decided 8/12, reference/docs/lago-ricette.md "Passo 3"): the small world behind
 * the crack of the Island's stump, where she is as small as an ant. A maze of giant blades of
 * grass on bare earth, with the old colony in a clearing in the middle.
 *
 * Drawn coarse: one character is a block of 3 x 3 tiles (world/meadow.ts expands it to 45 x 33
 * tiles and puts the tufts of grass, the giant things, the colony, the places of the materials
 * and of the Minuscoli on it; art/lakeGround.ts paints the earth).
 *
 *   #  blades of grass (she cannot go)   .  bare earth   m  moss   p  the trodden lane
 *   C  the clearing of the colony   E  the crack she comes in from (and goes out by)
 */
export const MEADOW_COARSE: readonly string[] = [
  '###############',
  '#mm...#.......#',
  '#m###.#.#####.#',
  '#.#.....#mmm#.#',
  '#.#.##.....#..#',
  '#...#.CCC.##.##',
  '###.#.CCC.....#',
  '#.....CpC.###.#',
  '#.###.#p#...#.#',
  '#mm.#..p#.#..m#',
  '#######E#######',
];

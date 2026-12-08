/**
 * The map of the Deep Waters, one character per tile (48 x 40, about 3 x 3.6 screens): the
 * canal comes in from the forest at the bottom (the way back to the lake); then open, dark water,
 * reeds by the forest, and the fog all around (n: water she cannot sail into). Far in the fog to
 * the north, the Island, with a bay of open water under it where the trawler lands (8/12, the
 * third step). world/deep.ts puts the things on it
 * (rocks, the fishing spots), art/lakeGround.ts paints it with the deep palette.
 *
 *   T forest   w deep water (the boat goes)   r water with reeds   n fog over the water
 */
export const DEEP_MAP: readonly string[] = [
  'nnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnn',
  'nnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnn',
  'nnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnn',
  'nnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnn',
  'nnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnn',
  'nnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnn',
  'nnnwwwwwwwwwwwwwnnnnwwwwwwwwwnnnwwwwwwwwwwwwwnnn',
  'nnnwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwnnn',
  'nnnnwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwnnnn',
  'nnnnwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwnnnn',
  'nnnwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwnnn',
  'nnnwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwnnn',
  'nnnwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwnnn',
  'nnnwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwnnn',
  'nnnwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwnnn',
  'nnnnwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwnnnn',
  'nnnnwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwnnnn',
  'nnnnwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwnnnn',
  'nnnwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwnnn',
  'nnnwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwnnn',
  'nnnwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwnnn',
  'nnnwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwnnn',
  'nnnwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwnnn',
  'nnnwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwnnn',
  'nnnwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwnnn',
  'nnnwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwnnn',
  'nnnwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwnnn',
  'nnnnwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwnnnn',
  'nnnnwrrwrwwwwwwwwwwwwwwwwwwwwwwwwwwwwwrrrrwwnnnn',
  'nnnwwrwrrwwwwwwwwwwwwwwwwwwwwwwwwwwwwwrrrwrwwnnn',
  'nnnwwwrrrwwwwwwwwwwwwwwwwwwwwwwwwwwwwwrrwrrwwnnn',
  'nnnTTwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwTTnnn',
  'TTTTTTTTwwwwwwwwwwwrrrwwwwrrwrwwwwwwwwwwTTTTTTTT',
  'TTTTTTTTTTTTTTwwwTrrrrwwwwrwrrTwwwTTTTTTTTTTTTTT',
  'TTTTTTTTTTTTTTTTTTTTTwwwwwwwTTTTTTTTTTTTTTTTTTTT',
  'TTTTTTTTTTTTTTTTTTTTTTTwwwTTTTTTTTTTTTTTTTTTTTTT',
  'TTTTTTTTTTTTTTTTTTTTTTTwwwTTTTTTTTTTTTTTTTTTTTTT',
  'TTTTTTTTTTTTTTTTTTTTTTTwwwTTTTTTTTTTTTTTTTTTTTTT',
  'TTTTTTTTTTTTTTTTTTTTTTTwwwTTTTTTTTTTTTTTTTTTTTTT',
  'TTTTTTTTTTTTTTTTTTTTTTTwwwTTTTTTTTTTTTTTTTTTTTTT',
];

/**
 * The Island (decided 8/12, reference/docs/lago-ricette.md "Passo 3"), one character per tile
 * (26 x 18, a little more than a screen: the camera follows her): at the far end of the Deep
 * Waters, the ants' land of origin. A beach all round, grass inside, the huge old stump to the
 * north with the crack at its foot (the way into the Prato Alto), the landing to the south where
 * the trawler is moored. world/island.ts puts the things on it, art/lakeGround.ts paints it with
 * the Deep Waters' dark water.
 *
 *   w deep water   s sand   g grass
 */
export const ISLAND_MAP: readonly string[] = [
  'wwwwwwwwwwwwwwwwwwwwwwwwww',
  'wwwwwwwwwwwwwwwwwwwwwwwwww',
  'wwwwwwwsssssssssssswwwwwww',
  'wwwwwsssggggggggggsssswwww',
  'wwwwssggggggggggggggggswww',
  'wwwssggggggggggggggggggsww',
  'wwwsggggggggggggggggggggsw',
  'wwssgggggggggggggggggggssw',
  'wwsgggggggggggggggggggggsw',
  'wwsggggggggggggggggggggssw',
  'wwssgggggggggggggggggggsww',
  'wwwsssgggggggggggggggsssww',
  'wwwwsssssggggggggsssssswww',
  'wwwwwssssssssssssssssswwww',
  'wwwwwwwwssssssssssswwwwwww',
  'wwwwwwwwwwwwwwwwwwwwwwwwww',
  'wwwwwwwwwwwwwwwwwwwwwwwwww',
  'wwwwwwwwwwwwwwwwwwwwwwwwww',
];

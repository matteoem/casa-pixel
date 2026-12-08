/**
 * The map of the recipe lake, one character per tile (51 x 41 tiles, about 3 x 4 screens), drawn
 * after the reference in reference/pacchetti/lago/01: the lake in the middle, the ring path around
 * it, the forest closing the edges. world/lake.ts puts the things on it, art/lakeGround.ts paints it.
 * The canal (columns 30-32, decided 8/12) leaves the lake to the north, under the bridge of the
 * ring path, into the forest: the way to the Deep Waters by boat.
 *
 *   T forest (she cannot go)   w water   r water with reeds
 *   g meadow   p path   s sand   h wheat (west)   f flowers (east)
 *   m undergrowth (north-west)   o orchard (north-east)
 */
export const LAKE_MAP: readonly string[] = [
  'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTwwwTTTTTTTTTTTTTTTTTT',
  'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTwwwTTTTTTTTTTTTTTTTTT',
  'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTwwwTTTTTTTTTTTTTTTTTT',
  'TTTTTTTTTTTTTTTTTTTTTTTTTTTgggwwwgooooTTTTTTTTTTTTT',
  'TTTTTmmmmmmmmmmmmggTTTTTTgggggwwwgooooooooTTTToTTTT',
  'TTTTmmmmmmmmmmmmmgggggggggggggwwwgoooooooooooooTTTT',
  'TTTTmmmmmmmmmmmmmgggggggggggggwwwgooooooooooooTTTTT',
  'TTTTmmmmmmmmpppppppppppppggpppwwwppppoooooooooTTTTT',
  'TTTTmmmmmmppppppppppppppppppppwwwpppppooooooooTTTTT',
  'TTTTmmmpppppppgggggggggppppppgwwwggppppppoooooTTTTT',
  'TTTTmmppppppgggggsssssggggggggwwwgggppppppooooTTTTT',
  'TTmmmmpppgggggggwwwwwssgggggggwwwggggggppppoooooTTT',
  'TThhhhppggggggwwwwwwwwsgggwwwwwwwwggggggppppggggTTT',
  'TThhhhppgggwwwwwwwwwwwwwwwwwwwwwwwwwwggggppppffffTT',
  'TTThhhppggwwwwwwwwwwwwwwwwwwwwwwwwwwwwggggpppffffTT',
  'TTThhhppggwwwwwwwwwwwwwwwwwwwwwwwwwwwwwggggppffffTT',
  'TTThhhppggwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwgggppffffTT',
  'TTThhhppgggwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwggppffffTT',
  'TTThhhppgggwwwwwwwwwwwwwwwwwwwwwwwwwwwwwgggppffffTT',
  'TThhhhppgggwwwwwwwwwwwwwwwwwwwwwwwwwwwwggggppffffTT',
  'TThhhhppggwwwwwwwwwwwwwwwwwwwwwwwwwwwwggggpppfffTTT',
  'TThhhhppggwwwwwwwwwwwwwwwwwwwwwwwwwwwwggggpppffffTT',
  'TThhhhppggrrrrrrrwwwwwwwwwwwwwwwwwwwwwwgggppfffffTT',
  'TThhhhppgggrrrrrrrwwwwwwwwwwwwwwwwwwwwwwggppfffffTT',
  'TThhhhppgggggggrrrrrwwwwwwwwwwwwwwwwwwwwggppfffffTT',
  'TThhhhpppgggggggrrrrwwwwwwwwwwwwwwwwwwwwggppfffffTT',
  'TThhhhpppppppgggggrrwwwwwwwwwwwwwwwwwwsgggppfffffTT',
  'TThhhhhpppppppgggggrwwwwwwwwwwwwwwwwwsggggppfffffTT',
  'TThhhhhhhhhpppppgggggwwwwwwwwwwwwwwwwgggppppfffffTT',
  'TTggggggggggpppppgggggggggwwwwwwwwwwgggpppppfffffTT',
  'TTggggggggggggpppppggggggggggwwwwwwggggpppffffffTTT',
  'TTgggggggggggggpppppppppggggggggggggggpppfffffffTTT',
  'TTTTgggggggggggggppppppppppggggggggggppppgggggTTTTT',
  'TTTTTTggggggggggggggggppppppppppppppppppggggTTTTTTT',
  'TTTTTTgggggggggggggggggggppppppppppppppgggggTTTTTTT',
  'TTTTTTggggggggggggggggggggggggggggggggggggggTTTTTTT',
  'TTTTTTgggTTgggTTTTTTTgggggggTTTgggggggggggggTTTTTTT',
  'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTggggTTTTTTTTT',
  'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
  'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
  'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
];

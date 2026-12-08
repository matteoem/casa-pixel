import { ALL_FISH } from './fish';
import { ALL_INSECTS, FAMILY_NAME, type InsectFamily } from './insects';

/**
 * The ants' museum, behind the crack in the kitchen skirting board: the entrance with the guide
 * ant, the big fish hall on the left and the big insect hall on the right. In each hall every
 * group has its own corner, and every creature its own case (core/museum.ts, world/museum.ts).
 */
export type Wing = 'fish' | 'insects';

export interface Hall {
  /** the id of the group (its corner of the hall) */
  readonly id: string;
  readonly name: string;
  readonly wing: Wing;
  /** the creatures shown, in the order of their cases */
  readonly members: readonly string[];
}

/** The fish groups, the six corners of the fish hall (from the entrance outwards). */
const FISH_HALLS: readonly Hall[] = [
  {
    id: 'museoPesciolini',
    name: 'Sala dei pesciolini',
    wing: 'fish',
    members: ['bookmarkMinnow', 'crumbGoldfish', 'inkBleak', 'ladleGoby', 'oreganoRoach', 'tomatoRudd', 'loafFish', 'friedEggFish', 'meatballPuffer', 'sprinkleFish'],
  },
  {
    id: 'museoFiume',
    name: 'Sala del fiume',
    wing: 'fish',
    members: ['tagliatellePerch', 'pencilChub', 'saffronTrout', 'cinnamonChar', 'forkPike', 'beerCarp', 'spaghettiEel', 'sushiKoi', 'sombreroFish', 'parchmentSturgeon', 'readingAngler'],
  },
  {
    id: 'museoFondale',
    name: 'Sala del fondale',
    wing: 'fish',
    // with the shark: the giants' corner is for the legendary ones
    members: ['teacupHermit', 'spoonCrab', 'cookieStar', 'apronShrimp', 'mozzarellaClam', 'nutcrackerLobster', 'tartTurtle', 'whiskTadpole', 'rollingPinShark'],
  },
  {
    id: 'museoMorbide',
    name: 'Sala delle creature morbide',
    wing: 'fish',
    members: ['pannaCottaJelly', 'cannoloSeahorse', 'ladleOctopus', 'inkSquid', 'strawberryAxolotl', 'tableclothRay'],
  },
  {
    // the Deep Waters (8/12): the far corner of the hall, the giants at the back, the little ones in front
    id: 'museoAbissi',
    name: 'Abissi',
    wing: 'fish',
    members: [
      'lanternQueen', 'ovenDragonfish', 'sprinkleWhaleShark',
      'breadstickEel', 'cheesePuffer', 'porciniJelly', 'saffronOctopus', 'mixerEel', 'chandelierAngler', 'weddingCakeTurtle',
      'soupLantern', 'gummyJelly', 'oliveFish', 'teabagRay', 'shellPasta', 'riceCrab', 'meringueSquid', 'pretzelSeahorse', 'quicheCrab', 'teapotNautilus',
    ],
  },
  {
    id: 'museoGiganti',
    name: 'I leggendari',
    wing: 'fish',
    members: ['grandChef', 'recipeLeviathan', 'panettoneWhale', 'pantryKraken'],
  },
];

const FAMILY_HALL: Readonly<Record<InsectFamily, string>> = {
  butterflies: 'museoFarfalle',
  beetles: 'museoColeotteri',
  bees: 'museoApi',
  hoppers: 'museoCavallette',
  water: 'museoAcqua',
  night: 'museoNotte',
  // the Minuscoli of the Prato Alto (8/12): the far corner of the insect hall, made wider
  tiny: 'museoMinuscoli',
};
const FAMILIES: readonly InsectFamily[] = ['butterflies', 'beetles', 'bees', 'hoppers', 'water', 'night', 'tiny'];

/** The insect families, the seven corners of the insect hall. */
const INSECT_HALLS: readonly Hall[] = FAMILIES.map((f) => ({
  id: FAMILY_HALL[f],
  name: FAMILY_NAME[f],
  wing: 'insects',
  members: ALL_INSECTS.filter((i) => i.family === f).map((i) => i.id),
}));

export const HALLS: readonly Hall[] = [...FISH_HALLS, ...INSECT_HALLS];

/**
 * How big a fish is drawn in the museum, from its longest real size: a compressed scale, so the
 * whale is clearly bigger than the minnow without filling the room.
 */
export function fishPx(maxCm: number): number {
  return maxCm <= 10 ? 24 : maxCm <= 30 ? 32 : maxCm <= 60 ? 40 : maxCm <= 120 ? 52 : maxCm <= 250 ? 72 : 104;
}

/** The size in the museum of any creature, fish or insect (px of its drawing). */
export function creaturePx(id: string): number {
  const f = ALL_FISH.find((x) => x.id === id);
  if (f) return fishPx(f.size[1]);
  return ALL_INSECTS.find((x) => x.id === id)?.px ?? 32;
}

/**
 * Inside the ants' colony (decided 9-10/12, reference/docs/lago-ricette.md "La colonia si visita"):
 * small rooms of earth joined by arches, like the rooms of the house (no camera).
 *
 *             [ nursery ]
 *                  |
 * [ magazzino ] — [ sala della regina ] — [ sala degli ospiti ]
 *       |               |
 * [ giardino ] —— [ ingresso ]  ← from the Prato Alto
 *
 * Who is where follows the stages (core/colony.ts, core/drop.ts): `colonyView` closes with a caved-in
 * passage every way into a room not rebuilt yet, and puts the Decana, the queen and the jar ant
 * where they are today. The ids of the rooms are in the saves (her furniture in the guest room).
 */
import { elderRoom, roomOpen, type ColonyRoom } from '../core/colony';
import { jarAntRoom } from '../core/drop';
import type { GameState } from '../core/state';
import { COLONY_AT, ELDER } from './meadow';
import type { Door, Placement, RoomDef, RoomId } from './types';
import { DOOR_ROW } from './geometry';

export const INGRESSO = 'coloniaIngresso';
export const REGINA = 'coloniaRegina';
/** the interactions of the colony's people and things (game/colonyRooms.ts) */
export const QUEEN = 'regina';
export const ALTAR = 'altareGoccia';
export const JAR_ANT = 'formicaMuseo:barattolo';
export const BLOCKED = 'passaggioCrollato';
export const JAR_NOTE = 'bigliettoBarattolo';
/** the portal at home (core/colonyPortal.ts) and its twin on the Island */
export const PORTAL = 'portaleColonia';
export const TWIN = 'portaleColoniaRitorno';
/** the twin by the Island's pier, and where she steps out of it */
export const TWIN_AT = { x: 8, y: 12 } as const;
export const TWIN_FRONT = { x: 9, y: 13 } as const;

/** Where she stands in the Prato Alto coming out of the colony: in front of its door. */
export const COLONY_DOOR_FRONT = { x: COLONY_AT.x + 2, y: COLONY_AT.y + COLONY_AT.h, facing: 'down' } as const;
/** Where she appears inside, coming in from the Prato Alto. */
export const COLONY_ARRIVE = { x: 4, y: 6, facing: 'up' } as const;

/** the glow of an amber lamp (its drop at the top) and of a clump of glowing mushrooms */
const LAMP = { r: 30, cx: 4, cy: 5 } as const;
const MUSH = { r: 26, cx: 6, cy: 6 } as const;

const room = (id: RoomId, name: string, width: number, height: number, doors: Door[], placements: Placement[]): RoomDef => ({
  id,
  name,
  width,
  height,
  floor: ['floorEarth0', 'floorEarth1', 'floorEarth0', 'floorEarth1', 'floorEarth3', 'floorEarth1', 'floorEarth0', 'floorEarth1', 'floorEarth1'],
  wall: 'earth',
  wallInteract: 'muroColonia',
  doors,
  placements: placements.map((p) => ({ ...p, fixed: true })),
});

const ingresso = room(INGRESSO, "L'ingresso della colonia", 9, 8, [
  { x: 4, y: 2, to: REGINA, arrive: { x: 7, y: 8, facing: 'up' } },
  { x: 0, y: 5, to: 'coloniaFunghi', arrive: { x: 9, y: 5, facing: 'left' } },
  // out to the Prato Alto (the scene walks her out: the meadow is a map, not a room to slide to)
  { x: 4, y: 7, to: 'prato', arrive: COLONY_DOOR_FRONT },
], [
  { sprite: 'gen:antGuard', x: 6, y: 4, interact: 'formicaColonia:guardia' },
  { sprite: 'gen:colonyGuardPost', x: 6, y: 3, w: 2, interact: 'postoGuardia' },
  { sprite: 'gen:colonyAmberLamp', x: 3, y: 3, interact: 'lampadaAmbra', light: LAMP },
  { sprite: 'gen:colonyAmberLamp', x: 5, y: 3, interact: 'lampadaAmbra', light: LAMP },
  { sprite: 'gen:colonyBanner', x: 2, y: 1, layer: 'wall', interact: 'stendardoColonia' },
]);

const regina = room(REGINA, 'La sala della regina', 14, 10, [
  { x: 10, y: 2, to: 'coloniaNursery', arrive: { x: 4, y: 6, facing: 'up' } },
  { x: 0, y: 6, to: 'coloniaMagazzino', arrive: { x: 7, y: 6, facing: 'left' } },
  { x: 13, y: 6, to: 'coloniaOspiti', arrive: { x: 1, y: 6, facing: 'right' } },
  { x: 7, y: 9, to: INGRESSO, arrive: { x: 4, y: 3, facing: 'down' } },
], [
  { sprite: 'gen:colonyAmberLamp', x: 4, y: 3, interact: 'lampadaAmbra', light: LAMP },
  { sprite: 'gen:colonyAmberLamp', x: 9, y: 3, interact: 'lampadaAmbra', light: LAMP },
]);

const magazzino = room('coloniaMagazzino', 'Il magazzino', 9, 9, [
  { x: 8, y: 6, to: REGINA, arrive: { x: 1, y: 6, facing: 'right' } },
  { x: 4, y: 8, to: 'coloniaFunghi', arrive: { x: 4, y: 3, facing: 'down' } },
], [
  { sprite: 'gen:colonyShelf', x: 1, y: 3, w: 2, interact: 'scaffaleColonia' },
  { sprite: 'gen:colonyShelf', x: 6, y: 3, w: 2, flip: true, interact: 'scaffaleColonia' },
  { sprite: 'gen:colonyAmberLamp', x: 3, y: 3, interact: 'lampadaAmbra', light: LAMP },
  { sprite: 'gen:colonySeedSack', x: 1, y: 5, interact: 'saccoSemi' },
  { sprite: 'gen:colonyCrumbs', x: 1, y: 6, interact: 'bricioleColonia' },
  { sprite: 'gen:colonyDewJars', x: 7, y: 4, interact: 'barattoliRugiada' },
]);

const funghi = room('coloniaFunghi', 'Il giardino di funghi', 11, 8, [
  { x: 4, y: 2, to: 'coloniaMagazzino', arrive: { x: 4, y: 7, facing: 'up' } },
  { x: 10, y: 5, to: INGRESSO, arrive: { x: 1, y: 5, facing: 'right' } },
], [
  { sprite: 'gen:antGardener', x: 7, y: 4, interact: 'formicaColonia:giardiniera' },
  { sprite: 'gen:craftMushLamp', x: 2, y: 3, interact: 'fungoColonia', light: { r: 34, cx: 6, cy: 5 } },
  { sprite: 'gen:craftMushStool', x: 8, y: 6, interact: 'fungoColonia' },
  { sprite: 'gen:craftMushStool', x: 2, y: 6, interact: 'fungoColonia' },
  { sprite: 'gen:colonyMushBed', x: 5, y: 6, w: 2, interact: 'aiuolaFunghi' },
  { sprite: 'gen:colonyGlowMush', x: 8, y: 3, interact: 'fungoColonia', light: MUSH },
  { sprite: 'gen:colonyGlowMush', x: 1, y: 4, interact: 'fungoColonia', light: MUSH },
]);

const nursery = room('coloniaNursery', 'La nursery', 9, 8, [{ x: 4, y: 7, to: REGINA, arrive: { x: 10, y: 3, facing: 'down' } }], [
  { sprite: 'gen:antNurse', x: 2, y: 4, interact: 'formicaColonia:balia' },
  { sprite: 'gen:antLarvae', x: 4, y: 4, w: 2, interact: 'larve' },
  { sprite: 'gen:colonyCradle', x: 7, y: 4, interact: 'cullaPetali' },
  { sprite: 'gen:colonyCradle', x: 6, y: 6, interact: 'cullaPetali' },
  { sprite: 'gen:colonyMobile', x: 4, y: 1, layer: 'wall', interact: 'giostrina' },
  { sprite: 'gen:colonyAmberLamp', x: 1, y: 3, interact: 'lampadaAmbra', light: LAMP },
  { sprite: 'gen:colonyDewJars', x: 7, y: 6, interact: 'barattoliRugiada' },
]);

const ospiti = room('coloniaOspiti', 'La sala degli ospiti', 12, 10, [{ x: 0, y: 6, to: REGINA, arrive: { x: 12, y: 6, facing: 'left' } }], []);

export const COLONY_ROOM_DEFS: readonly RoomDef[] = [ingresso, regina, magazzino, funghi, nursery, ospiti];

const isColonyRoom = (id: RoomId): id is ColonyRoom => COLONY_ROOM_DEFS.some((r) => r.id === id);

/** The queen on her throne at the far end of her hall; the Drop's altar in front of it, the jar ant beside. */
const QUEEN_AT = { x: 6, y: 3 } as const;
const ALTAR_AT = { x: 7, y: 6 } as const;

/**
 * The room as it is today: the passages into rooms not rebuilt yet caved in, and who stands where
 * (the Decana outside or in the storeroom, the queen once she is back, the jar ant with the Drop).
 * Any other room comes back as it is, but for the people who moved away from it.
 */
export function colonyView(def: RoomDef, s: GameState): RoomDef {
  const keep = (p: Placement) => !(p.interact === ELDER && def.id === 'prato' && elderRoom(s) !== 'prato') && !(p.interact === JAR_ANT && def.id !== REGINA && jarAntRoom(s) !== 'museo');
  if (!isColonyRoom(def.id)) {
    const jar = def.placements.find((p) => p.interact === JAR_ANT);
    const add: Placement[] = [];
    // the jar ant went with the Drop: a note where she stood
    if (jar && !keep(jar)) add.push({ sprite: 'gen:museumPlaque', x: jar.x, y: jar.y, interact: JAR_NOTE, fixed: true });
    // the twin of the portal, by the Island's pier, once she came through the first time
    if (def.id === 'isola' && s.colony.twin) add.push({ sprite: 'gen:colonyPortalTwin', ...TWIN_AT, w: 2, interact: TWIN, light: { r: 30, cx: 16, cy: 20 }, fixed: true });
    return def.placements.every(keep) && !add.length ? def : { ...def, placements: [...def.placements.filter(keep), ...add] };
  }
  const extra: Placement[] = [];
  // a closed way is not a door at all (a door is always walkable): earth, with the cave-in drawn on it
  const closed = (d: Door) => isColonyRoom(d.to) && !roomOpen(s, d.to);
  // a back-wall door caves in whole (16x48), a side or bottom one is a heap of rubble
  for (const d of def.doors.filter(closed)) extra.push({ sprite: d.y === DOOR_ROW ? 'gen:colonyDoorBlocked' : 'gen:colonyRubble', x: d.x, y: d.y, interact: BLOCKED, shadow: false, fixed: true });
  if (def.id === 'coloniaMagazzino' && elderRoom(s) === 'coloniaMagazzino') extra.push({ sprite: 'gen:antElder', x: 4, y: 4, interact: ELDER, shadow: false, fixed: true });
  if (def.id === REGINA) {
    const back = s.colony.stage >= 5;
    // the queen back on her throne, and her hall dressed again: the petal rug, the colony's banners
    if (back) extra.push({ sprite: 'gen:antQueen', ...QUEEN_AT, w: 2, h: 2, interact: QUEEN, fixed: true }, { sprite: 'gen:colonyPetalRug', x: 6, y: 5, w: 2, layer: 'floor', fixed: true }, { sprite: 'gen:colonyBanner', x: 5, y: 1, layer: 'wall', interact: 'stendardoColonia', fixed: true }, { sprite: 'gen:colonyBanner', x: 8, y: 1, layer: 'wall', interact: 'stendardoColonia', fixed: true });
    // the empty dais of a ruined hall: rubble where the throne will be
    else extra.push({ sprite: 'gen:colonyRubble', ...QUEEN_AT, interact: 'troneVuoto', shadow: false, fixed: true }, { sprite: 'gen:colonyRubble', x: QUEEN_AT.x + 1, y: QUEEN_AT.y, flip: true, interact: 'troneVuoto', shadow: false, fixed: true });
    // the altar comes with the Drop on it: the jar ant sets it there (game/colonyRooms.ts)
    if (s.colony.drop === 'altare') extra.push({ sprite: 'gen:dropAltar', ...ALTAR_AT, interact: ALTAR, light: { r: 26, cx: 8, cy: 6 }, fixed: true });
    if (jarAntRoom(s) === REGINA) extra.push({ sprite: 'gen:antJar', x: ALTAR_AT.x + 1, y: ALTAR_AT.y, interact: JAR_ANT, fixed: true });
  }
  return extra.length ? { ...def, doors: def.doors.filter((d) => !closed(d)), placements: [...def.placements, ...extra] } : def;
}

import { meets, requirementFor } from './gating';
import type { PieceSprite } from '../art/furniture';
import { tintOf, TINTS, type TintId } from '../art/tints';
import { ROOMS } from '../world/rooms';
import { addToBackpack, homeOf, placeItem, placementProblem, registerTemplate, registerViews, type HomeItem, type Template } from './home';
import type { RoomDef, RoomId } from '../world/types';
import type { GameState } from './state';

/**
 * What can be bought to furnish the house. Bought pieces arrive as a parcel (in the garden,
 * or at the front door until there is one); opening it puts the piece in the backpack.
 * Fabric colours are bought once per kind of piece and can then be switched freely.
 */
export interface CatalogEntry {
  readonly id: string;
  readonly sprite: PieceSprite;
  readonly name: string;
  readonly price: number;
  readonly template: Template;
}

export const FURNITURE_SHOP: readonly CatalogEntry[] = [
  { id: 'pianta-piccola', sprite: 'gen:plantBushySmall', name: 'Piantina', price: 20, template: { interact: 'pianta' } },
  { id: 'sansevieria', sprite: 'gen:snakePlant', name: 'Sansevieria', price: 30, template: { interact: 'pianta' } },
  { id: 'pianta-grande', sprite: 'gen:plantBushy', name: 'Pianta grande', price: 40, template: { interact: 'pianta' } },
  { id: 'lampada', sprite: 'gen:floorLamp', name: 'Lampada da terra', price: 45, template: { interact: 'lampada', light: { r: 60, cx: 8, cy: 6 } } },
  { id: 'applique', sprite: 'gen:sconce', name: 'Applique', price: 35, template: { layer: 'wall', interact: 'applique', light: { r: 44, cx: 8, cy: 9 } } },
  { id: 'orologio', sprite: 'gen:wallClock', name: 'Orologio da parete', price: 30, template: { layer: 'wall', dy: 13, interact: 'orologio' } },
  { id: 'quadretti', sprite: 'gen:framedPictures', name: 'Quadretti', price: 35, template: { layer: 'wall', w: 2, dy: 1, interact: 'quadretti' } },
  { id: 'quadroDorato', sprite: 'gen:painting', name: 'Quadro con la cornice dorata', price: 45, template: { layer: 'wall', w: 2, dy: 12, interact: 'quadro' } },
  { id: 'comodino', sprite: 'gen:nightstand', name: 'Comodino', price: 40, template: { interact: 'comodino', surface: { dy: -11 } } },
  { id: 'mobiletto', sprite: 'gen:credenza', name: 'Credenza', price: 45, template: { interact: 'credenze', surface: { dy: -9 } } },
  { id: 'mobile', sprite: 'gen:cabinet', name: 'Mobile di legno', price: 50, template: { interact: 'mobile', surface: { dy: -21 } } },
  { id: 'poltrona', sprite: 'gen:armchairRed', name: 'Poltrona', price: 80, template: { interact: 'poltroncina' } },
  { id: 'tappetino', sprite: 'gen:bedsideRug', name: 'Tappeto piccolo', price: 45, template: { w: 2, h: 2, layer: 'floor' } },
  { id: 'sedia', sprite: 'gen:diningChair', name: 'Sedia', price: 25, template: { interact: 'sedia' } },
  // indoors
  { id: 'libreria', sprite: 'gen:bookcase', name: 'Libreria', price: 90, template: { w: 2, interact: 'libreria', againstWall: true } },
  { id: 'monstera', sprite: 'gen:monstera', name: 'Monstera', price: 45, template: { interact: 'pianta' } },
  { id: 'cactus', sprite: 'gen:cactus', name: 'Cactus', price: 15, template: { interact: 'pianta' } },
  { id: 'ficus', sprite: 'gen:fiddleFig', name: 'Ficus lyrata', price: 50, template: { interact: 'pianta' } },
  { id: 'lampada-carta', sprite: 'gen:paperLamp', name: 'Lampada di carta', price: 45, template: { interact: 'lampada', light: { r: 56, cx: 7, cy: 5 } } },
  { id: 'tavolino-tondo', sprite: 'gen:sideTable', name: 'Tavolino tondo', price: 30, template: { interact: 'tavolinoTondo' } },
  { id: 'pouf', sprite: 'gen:beanbag', name: 'Pouf', price: 40, template: { interact: 'pouf' } },
  { id: 'giradischi', sprite: 'gen:recordPlayer', name: 'Giradischi', price: 70, template: { interact: 'giradischi', againstWall: true } },
  { id: 'acquario', sprite: 'gen:aquarium', name: 'Acquario', price: 80, template: { interact: 'acquario' } },
  { id: 'moka', sprite: 'gen:mokaTray', name: 'Moka e tazzine', price: 20, template: { interact: 'moka', layer: 'surface' } },
  { id: 'mensola-libri', sprite: 'gen:bookShelf', name: 'Mensola con libri', price: 35, template: { layer: 'wall', w: 2, dy: 18, interact: 'mensolaLibri' } },
  { id: 'cornice', sprite: 'gen:pictureFrame', name: 'Cornice', price: 15, template: { layer: 'wall', dy: 14, interact: 'cornice' } },
  { id: 'tappeto-tondo', sprite: 'gen:roundRug', name: 'Tappeto ovale', price: 60, template: { layer: 'floor', w: 3, h: 2 } },
  { id: 'poltrona-plaid', sprite: 'gen:cozyArmchair', name: 'Poltrona col plaid', price: 70, template: { interact: 'poltroncina' } },
  { id: 'cuscinone', sprite: 'gen:floorCushion', name: 'Cuscinone', price: 20, template: { interact: 'cuscino', solid: false } },
  // outdoors
  { id: 'geranio', sprite: 'gen:potGeranium', name: 'Vaso di gerani', price: 20, template: { interact: 'pianta' } },
  { id: 'limone', sprite: 'gen:potLemon', name: 'Limone in vaso', price: 45, template: { interact: 'pianta' } },
  { id: 'lavanda', sprite: 'gen:potLavender', name: 'Lavanda', price: 25, template: { interact: 'pianta' } },
  { id: 'fioriera', sprite: 'gen:planterBox', name: 'Fioriera', price: 40, template: { w: 2, interact: 'fioriera', againstWall: true } },
  { id: 'fontanella', sprite: 'gen:birdBath', name: 'Fontanella', price: 50, template: { interact: 'fontanella' } },
  { id: 'lucine', sprite: 'gen:fairyLights', name: 'Lucine', price: 40, template: { layer: 'wall', w: 2, dy: 20, interact: 'lucine', overlay: true, light: { r: 30, cx: 16, cy: 8 } } },
  { id: 'lucineBlu', sprite: 'gen:fairyLightsBlue', name: 'Lucine blu ghiaccio', price: 40, template: { layer: 'wall', w: 2, dy: 20, interact: 'lucine', overlay: true, light: { r: 30, cx: 16, cy: 8 } } },
  { id: 'lucineLunghe', sprite: 'gen:fairyLightsLong', name: 'Filo di lucine lungo', price: 60, template: { layer: 'wall', w: 3, dy: 22, interact: 'lucine', overlay: true, light: { r: 40, cx: 24, cy: 4 } } },
  { id: 'sdraio', sprite: 'gen:deckChair', name: 'Sdraio', price: 35, template: { interact: 'sdraio' } },
  { id: 'annaffiatoio', sprite: 'gen:wateringCan', name: 'Annaffiatoio', price: 10, template: { interact: 'annaffiatoio', solid: false } },
  { id: 'panchina', sprite: 'gen:gardenBench', name: 'Panchina', price: 55, template: { w: 2, interact: 'panchina' } },
  { id: 'lanterna', sprite: 'gen:gardenLantern', name: 'Lanterna da giardino', price: 40, template: { interact: 'lanterna', light: { r: 40, cx: 8, cy: 8 } } },
  // walls
  { id: 'girasoli', sprite: 'gen:paintSunflowers', name: 'Quadro dei girasoli', price: 35, template: { layer: 'wall', dy: 14, interact: 'quadroNuovo' } },
  { id: 'gatto', sprite: 'gen:paintCat', name: 'Quadro del gatto', price: 35, template: { layer: 'wall', dy: 14, interact: 'quadroNuovo' } },
  { id: 'montagne', sprite: 'gen:paintMountains', name: 'Tramonto in montagna', price: 50, template: { layer: 'wall', w: 2, dy: 14, interact: 'quadroNuovo' } },
  { id: 'astratto', sprite: 'gen:paintAbstract', name: 'Quadro astratto', price: 40, template: { layer: 'wall', dy: 12, interact: 'quadroNuovo' } },
  { id: 'mappa', sprite: 'gen:paintMap', name: 'Mappa antica', price: 50, template: { layer: 'wall', w: 2, dy: 14, interact: 'mappa' } },
  { id: 'specchio-sole', sprite: 'gen:sunMirror', name: 'Specchio a raggiera', price: 45, template: { layer: 'wall', dy: 12, dx: -2, interact: 'specchioSole' } },
  { id: 'pothos', sprite: 'gen:hangingPothos', name: 'Pothos pendente', price: 35, template: { layer: 'wall', dy: 6, interact: 'pianta' } },
  { id: 'cucu', sprite: 'gen:cuckooClock', name: 'Orologio a cucù', price: 55, template: { layer: 'wall', dy: 10, interact: 'cucu' } },
  { id: 'succulente', sprite: 'gen:succulentShelf', name: 'Mensolina con succulente', price: 30, template: { layer: 'wall', w: 2, dy: 22, interact: 'pianta' } },
  { id: 'portafoto', sprite: 'gen:photoFrameWall', name: 'Portafoto da parete', price: 25, template: { layer: 'wall', w: 2, dx: 4, dy: 14, interact: 'cornice' } },
  // rugs
  { id: 'tappeto-giallo', sprite: 'gen:rugRound', name: 'Tappeto tondo giallo', price: 55, template: { layer: 'floor', w: 3, h: 3 } },
  { id: 'passatoia', sprite: 'gen:rugRunner', name: 'Passatoia', price: 40, template: { layer: 'floor', w: 1, h: 3 } },
  { id: 'tappeto-righe', sprite: 'gen:rugStripes', name: 'Tappeto a righe', price: 50, template: { layer: 'floor', w: 3, h: 2 } },
  { id: 'tappeto-peloso', sprite: 'gen:rugShaggy', name: 'Tappeto peloso', price: 60, template: { layer: 'floor', w: 3, h: 2 } },
  { id: 'tappeto-berbero', sprite: 'gen:rugBerber', name: 'Tappeto berbero', price: 60, template: { layer: 'floor', w: 3, h: 2 } },
  { id: 'tappeto-scacchi', sprite: 'gen:rugCheck', name: 'Tappeto a scacchi', price: 45, template: { layer: 'floor', w: 2, h: 2 } },
  // small things for tops (tables, nightstand, cupboards)
  { id: 'vaso-fiori', sprite: 'gen:vaseFlowers', name: 'Vaso di fiori', price: 20, template: { layer: 'surface', interact: 'fiori' } },
  { id: 'libri', sprite: 'gen:bookStack', name: 'Pila di libri', price: 15, template: { layer: 'surface', interact: 'libri' } },
  { id: 'lampadina', sprite: 'gen:tableLamp', name: 'Lampada da comodino', price: 30, template: { layer: 'surface', interact: 'lampada', light: { r: 26, cx: 6, cy: 4 } } },
  { id: 'portafoto-tavolo', sprite: 'gen:photoFrameDesk', name: 'Portafoto da tavolo', price: 15, template: { layer: 'surface', interact: 'cornice' } },
  { id: 'orchidea', sprite: 'gen:orchid', name: 'Orchidea', price: 30, template: { layer: 'surface', interact: 'pianta' } },
  { id: 'bonsai', sprite: 'gen:bonsai', name: 'Bonsai', price: 40, template: { layer: 'surface', interact: 'pianta' } },
  { id: 'candela', sprite: 'gen:candleJar', name: 'Candela profumata', price: 15, template: { layer: 'surface', interact: 'candela', light: { r: 18, cx: 4, cy: 2 } } },
  { id: 'fruttiera', sprite: 'gen:fruitBowl', name: 'Fruttiera', price: 20, template: { layer: 'surface', interact: 'fruttiera' } },
  { id: 'sveglia', sprite: 'gen:alarmClock', name: 'Sveglia', price: 15, template: { layer: 'surface', interact: 'sveglia' } },
  { id: 'radiolina', sprite: 'gen:radio', name: 'Radiolina', price: 35, template: { layer: 'surface', interact: 'radio' } },
  // a second bed
  { id: 'letto-fiori', sprite: 'gen:bedCream', name: 'Letto con trapunta a fiori', price: 150, template: { w: 3, h: 3, interact: 'letto' } },
  // the things that used to be drawn on the furniture: now they go wherever she wants
  { id: 'macchinetta', sprite: 'gen:coffeeMachine', name: 'Macchinetta del caffè', price: 40, template: { layer: 'surface', interact: 'caffe' } },
  { id: 'asciugamani', sprite: 'gen:towelStack', name: 'Asciugamani piegati', price: 10, template: { layer: 'surface', interact: 'asciugamani' } },
  { id: 'pentola', sprite: 'gen:cookingPot', name: 'Pentola', price: 15, template: { layer: 'surface', interact: 'pentola' } },
  { id: 'piantina', sprite: 'gen:smallPlant', name: 'Piantina in vaso', price: 15, template: { layer: 'surface', interact: 'pianta' } },
  { id: 'boccette', sprite: 'gen:bathBottles', name: 'Shampoo e sapone', price: 10, template: { layer: 'surface', interact: 'boccette' } },
];

for (const e of FURNITURE_SHOP) registerTemplate(e.sprite, e.template);

// pieces with a front, a back and a side (the other side is the mirror)
registerViews('gen:sofa', {
  back: 'gen:sofa@back',
  // from above, a sofa against a side wall looks long: its side view is drawn that way
  side: 'gen:sofa@side',
  // side: the drawing starts 5px in; -5 puts its back flush with the wall (mirrored: the other wall)
  shape: { front: { w: 3, h: 1, dx: 0 }, back: { w: 3, h: 1, dx: 0 }, side: { w: 2, h: 3, dx: -5 } },
});
const wide = { front: { dx: -4 }, back: { dx: -4 }, side: { dx: -4 } };
registerViews('gen:armchairRed', { back: 'gen:armchairRed@back', side: 'gen:armchairRed@side', shape: wide });
registerViews('gen:cozyArmchair', { back: 'gen:cozyArmchair@back', side: 'gen:cozyArmchair@side', shape: wide });
registerViews('gen:diningChair', { back: 'gen:diningChair@back', side: 'gen:diningChair@side' });
registerViews('gen:gardenChair', { back: 'gen:gardenChair@back', side: 'gen:gardenChair@side' });
// cabinets and the like: one tile whichever way they face (against a wall only from the front)
for (const s of ['cabinet', 'nightstand', 'credenza', 'bathCabinet', 'fridge', 'aquarium'] as const) registerViews(`gen:${s}`, { back: `gen:${s}@back`, side: `gen:${s}@side` });
registerViews('gen:recordPlayer', { back: 'gen:recordPlayer@back', side: 'gen:recordPlayer@side', shape: { side: { againstWall: false } } });
registerViews('gen:bookcase', { back: 'gen:bookcase@back', side: 'gen:bookcase@side', shape: { front: { w: 2, h: 1 }, back: { w: 2, h: 1 }, side: { w: 1, h: 2, againstWall: false } } });
registerViews('gen:planterBox', { back: 'gen:planterBox@back', side: 'gen:planterBox@side', shape: { front: { w: 2 }, back: { w: 2 }, side: { w: 1, againstWall: false } } });
registerViews('gen:dryingRack', { back: 'gen:dryingRack@back', side: 'gen:dryingRack@side', shape: { front: { w: 3 }, back: { w: 3 }, side: { w: 1 } } });
// beds: turned on the side the headboard is on the left; the oval table is the same from behind
const bed = { front: { w: 3, h: 3 }, back: { w: 3, h: 3 }, side: { w: 4, h: 2 } };
registerViews('gen:bed', { back: 'gen:bed@back', side: 'gen:bed@side', shape: bed });
registerViews('gen:bedCream', { back: 'gen:bedCream@back', side: 'gen:bedCream@side', shape: bed });
// tables: the same from behind; turned, they go away from the viewer
registerViews('gen:kitchenTable', { side: 'gen:kitchenTable@side', shape: { front: { w: 3, h: 1 }, back: { w: 3, h: 1 }, side: { w: 1, h: 3 } } });
registerViews('gen:diningTable', { side: 'gen:diningTable@side', shape: { front: { w: 3, h: 2 }, back: { w: 3, h: 2 }, side: { w: 2, h: 3 } } });
registerViews('gen:ovalTable', { side: 'gen:ovalTable@side', shape: { front: { w: 4, h: 2 }, back: { w: 4, h: 2 }, side: { w: 2, h: 4 } } });
registerViews('gen:gardenBench', { back: 'gen:gardenBench@back', side: 'gen:gardenBench@side', shape: { front: { w: 2 }, back: { w: 2 }, side: { w: 1 } } });
registerViews('gen:deckChair', { back: 'gen:deckChair@back', side: 'gen:deckChair@side', shape: { front: { dx: -2 }, back: { dx: -2 }, side: { dx: -3 } } });

export const TINT_PRICE = 30;

/** Default names for the pieces of the house (what the backpack shows). */
const HOUSE_NAMES: Partial<Record<PieceSprite, string>> = {
  sofa: 'Divano', armchair: 'Poltrona', 'gen:sofa': 'Divano', 'gen:bed': 'Letto', 'gen:rug': 'Tappeto', 'gen:bathMat': 'Tappetino del bagno', 'gen:diningTable': 'Tavolo', 'gen:kitchenTable': 'Tavolino', 'gen:fridge': 'Frigo', 'gen:cabinet': 'Mobile di legno', 'gen:coffeeMachine': 'Macchinetta del caffè', 'gen:painting': 'Quadro', 'gen:wallPlates': 'Piatti decorativi', 'gen:kitchenShelf': 'Mensola', 'gen:coatHook': 'Appendiabiti', 'gen:bathCabinet': 'Mobiletto', 'gen:credenza': 'Credenza', 'gen:gardenChair': 'Sedia da esterno', 'gen:nightstand': 'Comodino', 'gen:bathBottles': 'Shampoo e sapone', 'gen:towelStack': 'Asciugamani piegati', 'gen:cookingPot': 'Pentola', 'gen:smallPlant': 'Piantina in vaso', 'gen:armchairRed': 'Poltrona', 'gen:diningChair': 'Sedia', diningTable: 'Tavolo', kitchenTable: 'Tavolino', bed: 'Letto', fridge: 'Frigo',
  rug: 'Tappeto', bedsideRug: 'Tappeto piccolo', bathMat: 'Tappetino del bagno', coffeeCabinet: 'Mobile del caffè',
  painting: 'Quadro', wallPlates: 'Piatti decorativi', kitchenShelf: 'Mensola', coatHook: 'Appendiabiti', bathCabinet: 'Mobiletto',
  chairLeft: 'Sedia', chairRight: 'Sedia', chairFront: 'Sedia', chairBack: 'Sedia', credenzaTowels: 'Credenza', credenzaPot: 'Credenza',
};

export function itemName(sprite: PieceSprite): string {
  return FURNITURE_SHOP.find((e) => e.sprite === sprite)?.name ?? EXTRA_NAMES.get(sprite) ?? HOUSE_NAMES[sprite] ?? 'Mobile';
}

export type BuyResult = { ok: true; state: GameState } | { ok: false; reason: 'monetine' | 'già tuo' | 'non si colora' | 'non esiste' | 'bloccato' };

/** Pieces that are not for sale (advent, streak rewards): their name and how they behave. */
const EXTRA_NAMES = new Map<string, string>();
export function registerPiece(sprite: PieceSprite, name: string, template: Template): void {
  EXTRA_NAMES.set(sprite, name);
  registerTemplate(sprite, template);
}

/** A fresh id for one more piece of this kind. */
export function newUid(state: GameState, sprite: PieceSprite): string {
  return nextUid(state, sprite);
}

function nextUid(state: GameState, sprite: PieceSprite): string {
  const home = homeOf(state.home, ROOMS);
  const all = [...home.placed, ...home.backpack, ...state.parcels].map((i) => i.uid);
  let n = 1;
  while (all.includes(`${sprite}#${n}`)) n++;
  return `${sprite}#${n}`;
}

export function buyFurniture(state: GameState, id: string): BuyResult {
  const e = FURNITURE_SHOP.find((x) => x.id === id);
  if (!e) return { ok: false, reason: 'non esiste' };
  if (!meets(state, requirementFor('mobili', e.price))) return { ok: false, reason: 'bloccato' };
  if (state.coins < e.price) return { ok: false, reason: 'monetine' };
  const item: HomeItem = { uid: nextUid(state, e.sprite), sprite: e.sprite };
  return { ok: true, state: { ...state, coins: state.coins - e.price, parcels: [...state.parcels, item] } };
}

/** Opens the first parcel waiting: its piece goes into the backpack. Null if there is none. */
export function openParcel(state: GameState): { state: GameState; item: HomeItem } | null {
  const [item, ...rest] = state.parcels;
  if (!item) return null;
  return { item, state: receivePiece({ ...state, parcels: rest }, item) };
}

/**
 * A piece goes into the backpack (a parcel opened, a prize collected, a present): every piece that
 * arrives is new (by its uid, also a second one of the same kind), the dot on Arreda until she looks.
 */
export function receivePiece(state: GameState, item: HomeItem): GameState {
  const home = homeOf(state.home, ROOMS);
  return {
    ...state,
    home: addToBackpack(home, item),
    seenPieces: state.seenPieces.includes(item.sprite) ? state.seenPieces : [...state.seenPieces, item.sprite],
    newPieces: state.newPieces.includes(item.uid) ? state.newPieces : [...state.newPieces, item.uid],
  };
}

/** Something already in the backpack that just arrived: new too (a poster with no free wall, the portal). */
/**
 * A piece placed at a spot, or at the free spot closest to it that keeps the room working (the
 * magic portals); no room at all: it waits in the backpack, marked new.
 */
export function placeNear(state: GameState, item: HomeItem, spot: { readonly room: RoomId; readonly x: number; readonly y: number }): GameState {
  const home = homeOf(state.home, ROOMS);
  const def = ROOMS[spot.room] as RoomDef;
  const spots: { x: number; y: number }[] = [];
  for (let y = 0; y < def.height; y++) for (let x = 0; x < def.width; x++) spots.push({ x, y });
  const far = (p: { x: number; y: number }) => Math.abs(p.x - spot.x) + Math.abs(p.y - spot.y);
  spots.sort((a, b) => far(a) - far(b));
  const free = spots.find((p) => placementProblem(def, home, item, p.x, p.y, ROOMS) === null);
  if (free) return { ...state, home: placeItem(home, item, spot.room, free.x, free.y) };
  return markNew({ ...state, home: { ...home, backpack: [...home.backpack, item] } }, item.uid);
}

export function markNew(state: GameState, uid: string): GameState {
  return state.newPieces.includes(uid) ? state : { ...state, newPieces: [...state.newPieces, uid] };
}

/** She opened Arreda: the new pieces are seen. */
export function seenNewPieces(state: GameState): GameState {
  return state.newPieces.length ? { ...state, newPieces: [] } : state;
}

/** Pieces that share their colours (one colour bought for a chair works for all chairs). */
export function tintGroup(sprite: PieceSprite): string {
  const name = (sprite.split('@')[0] ?? sprite).replace(/^gen:/, '');
  return name.startsWith('chair') || name === 'diningChair' ? 'sedia' : name;
}

/** The colours she can give this kind of piece: its own, plus the ones she bought. */
export function ownedTints(state: GameState, sprite: PieceSprite): TintId[] {
  const base = tintOf(sprite);
  if (!base) return [];
  const g = tintGroup(sprite);
  const bought = state.tints.filter((t) => t.startsWith(`${g}:`)).map((t) => t.slice(g.length + 1) as TintId);
  return [base, ...(Object.keys(TINTS) as TintId[]).filter((t) => t !== base && bought.includes(t))];
}

export function buyTint(state: GameState, sprite: PieceSprite, tint: TintId): BuyResult {
  if (!tintOf(sprite)) return { ok: false, reason: 'non si colora' };
  if (!meets(state, requirementFor('mobili', TINT_PRICE))) return { ok: false, reason: 'bloccato' };
  if (ownedTints(state, sprite).includes(tint)) return { ok: false, reason: 'già tuo' };
  if (state.coins < TINT_PRICE) return { ok: false, reason: 'monetine' };
  return { ok: true, state: { ...state, coins: state.coins - TINT_PRICE, tints: [...state.tints, `${tintGroup(sprite)}:${tint}`] } };
}

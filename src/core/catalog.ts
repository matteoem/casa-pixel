import type { PieceSprite } from '../art/furniture';
import { tintOf, TINTS, type TintId } from '../art/tints';
import { ROOMS } from '../world/rooms';
import { addToBackpack, homeOf, registerTemplate, registerViews, type HomeItem, type Template } from './home';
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
  { id: 'pianta-piccola', sprite: 'plantBushySmall', name: 'Piantina', price: 20, template: { interact: 'pianta' } },
  { id: 'sansevieria', sprite: 'snakePlant', name: 'Sansevieria', price: 30, template: { interact: 'pianta' } },
  { id: 'pianta-grande', sprite: 'plantBushy', name: 'Pianta grande', price: 40, template: { interact: 'pianta' } },
  { id: 'lampada', sprite: 'floorLamp', name: 'Lampada da terra', price: 45, template: { interact: 'lampada', light: { r: 60, cx: 8, cy: 6 } } },
  { id: 'applique', sprite: 'sconce', name: 'Applique', price: 35, template: { layer: 'wall', interact: 'applique', light: { r: 44, cx: 8, cy: 9 } } },
  { id: 'orologio', sprite: 'wallClock', name: 'Orologio da parete', price: 30, template: { layer: 'wall', dy: 13, interact: 'orologio' } },
  { id: 'quadretti', sprite: 'framedPictures', name: 'Quadretti', price: 35, template: { layer: 'wall', w: 2, dy: 1, interact: 'quadretti' } },
  { id: 'comodino', sprite: 'nightstand', name: 'Comodino', price: 40, template: { interact: 'comodino', light: { r: 34, cx: 8, cy: 4 } } },
  { id: 'mobiletto', sprite: 'credenzaPlant', name: 'Mobiletto con pianta', price: 50, template: { interact: 'credenze' } },
  { id: 'poltrona', sprite: 'gen:armchairRed', name: 'Poltrona', price: 80, template: { interact: 'poltroncina' } },
  { id: 'tappetino', sprite: 'bedsideRug', name: 'Tappeto piccolo', price: 45, template: { w: 2, h: 2, layer: 'floor' } },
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
  { id: 'lucine', sprite: 'gen:fairyLights', name: 'Lucine', price: 40, template: { layer: 'wall', w: 2, dy: 20, interact: 'lucine', light: { r: 30, cx: 16, cy: 8 } } },
  { id: 'sdraio', sprite: 'gen:deckChair', name: 'Sdraio', price: 35, template: { interact: 'sdraio' } },
  { id: 'annaffiatoio', sprite: 'gen:wateringCan', name: 'Annaffiatoio', price: 10, template: { interact: 'annaffiatoio', solid: false } },
  { id: 'panchina', sprite: 'gen:gardenBench', name: 'Panchina', price: 55, template: { w: 2, interact: 'panchina' } },
  { id: 'lanterna', sprite: 'gen:gardenLantern', name: 'Lanterna da giardino', price: 40, template: { interact: 'lanterna', light: { r: 40, cx: 8, cy: 8 } } },
];

for (const e of FURNITURE_SHOP) registerTemplate(e.sprite, e.template);

// pieces with a front, a back and a side (the other side is the mirror)
registerViews('gen:sofa', {
  back: 'gen:sofa@back',
  // from above, a sofa against a side wall looks long: the generated side view is a short
  // profile, so the side is the one drawn in code (same green velvet, same red cushion)
  side: 'sofa',
  shape: { front: { w: 3, h: 1, dx: 0 }, back: { w: 3, h: 1, dx: 0 }, side: { w: 2, h: 3, dx: 0 } },
});
const wide = { front: { dx: -4 }, back: { dx: -4 }, side: { dx: -4 } };
registerViews('gen:armchairRed', { back: 'gen:armchairRed@back', side: 'gen:armchairRed@side', shape: wide });
registerViews('gen:cozyArmchair', { back: 'gen:cozyArmchair@back', side: 'gen:cozyArmchair@side', shape: wide });
registerViews('gen:diningChair', { back: 'gen:diningChair@back', side: 'gen:diningChair@side' });
registerViews('gen:gardenBench', { back: 'gen:gardenBench@back', side: 'gen:gardenBench@side', shape: { front: { w: 2 }, back: { w: 2 }, side: { w: 1 } } });
registerViews('gen:deckChair', { back: 'gen:deckChair@back', side: 'gen:deckChair@side', shape: { front: { dx: -2 }, back: { dx: -2 }, side: { dx: -3 } } });

export const TINT_PRICE = 30;

/** Default names for the pieces of the house (what the backpack shows). */
const HOUSE_NAMES: Partial<Record<PieceSprite, string>> = {
  sofa: 'Divano', armchair: 'Poltrona', 'gen:sofa': 'Divano', 'gen:armchairRed': 'Poltrona', 'gen:diningChair': 'Sedia', diningTable: 'Tavolo', kitchenTable: 'Tavolino', bed: 'Letto', fridge: 'Frigo',
  rug: 'Tappeto', bedsideRug: 'Tappeto piccolo', bathMat: 'Tappetino del bagno', coffeeCabinet: 'Mobile del caffè',
  painting: 'Quadro', wallPlates: 'Piatti decorativi', kitchenShelf: 'Mensola', coatHook: 'Appendiabiti', bathCabinet: 'Mobiletto',
  chairLeft: 'Sedia', chairRight: 'Sedia', chairFront: 'Sedia', chairBack: 'Sedia', credenzaTowels: 'Credenza', credenzaPot: 'Credenza',
};

export function itemName(sprite: PieceSprite): string {
  return FURNITURE_SHOP.find((e) => e.sprite === sprite)?.name ?? EXTRA_NAMES.get(sprite) ?? HOUSE_NAMES[sprite] ?? 'Mobile';
}

export type BuyResult = { ok: true; state: GameState } | { ok: false; reason: 'monetine' | 'già tuo' | 'non si colora' | 'non esiste' };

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
  if (state.coins < e.price) return { ok: false, reason: 'monetine' };
  const item: HomeItem = { uid: nextUid(state, e.sprite), sprite: e.sprite };
  return { ok: true, state: { ...state, coins: state.coins - e.price, parcels: [...state.parcels, item] } };
}

/** Opens the first parcel waiting: its piece goes into the backpack. Null if there is none. */
export function openParcel(state: GameState): { state: GameState; item: HomeItem } | null {
  const [item, ...rest] = state.parcels;
  if (!item) return null;
  return { item, state: { ...state, parcels: rest, home: addToBackpack(homeOf(state.home, ROOMS), item) } };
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
  if (ownedTints(state, sprite).includes(tint)) return { ok: false, reason: 'già tuo' };
  if (state.coins < TINT_PRICE) return { ok: false, reason: 'monetine' };
  return { ok: true, state: { ...state, coins: state.coins - TINT_PRICE, tints: [...state.tints, `${tintGroup(sprite)}:${tint}`] } };
}

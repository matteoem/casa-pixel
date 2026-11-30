import type { FurnitureKey } from '../art/furniture';
import { TINTABLE, TINTS, type TintId } from '../art/tints';
import { ROOMS } from '../world/rooms';
import { addToBackpack, homeOf, registerTemplate, type HomeItem, type Template } from './home';
import type { GameState } from './state';

/**
 * What can be bought to furnish the house. Bought pieces arrive as a parcel (in the garden,
 * or at the front door until there is one); opening it puts the piece in the backpack.
 * Fabric colours are bought once per kind of piece and can then be switched freely.
 */
export interface CatalogEntry {
  readonly id: string;
  readonly sprite: FurnitureKey;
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
  { id: 'poltrona', sprite: 'armchair', name: 'Poltrona', price: 80, template: { interact: 'poltroncina' } },
  { id: 'tappetino', sprite: 'bedsideRug', name: 'Tappeto piccolo', price: 45, template: { w: 2, h: 2, layer: 'floor' } },
  { id: 'sedia', sprite: 'chairRight', name: 'Sedia', price: 25, template: { interact: 'sedia' } },
];

for (const e of FURNITURE_SHOP) registerTemplate(e.sprite, e.template);

export const TINT_PRICE = 30;

/** Default names for the pieces of the house (what the backpack shows). */
const HOUSE_NAMES: Partial<Record<FurnitureKey, string>> = {
  sofa: 'Divano', armchair: 'Poltrona', diningTable: 'Tavolo', kitchenTable: 'Tavolino', bed: 'Letto', fridge: 'Frigo',
  rug: 'Tappeto', bedsideRug: 'Tappeto piccolo', bathMat: 'Tappetino del bagno', coffeeCabinet: 'Mobile del caffè',
  painting: 'Quadro', wallPlates: 'Piatti decorativi', kitchenShelf: 'Mensola', coatHook: 'Appendiabiti', bathCabinet: 'Mobiletto',
  chairLeft: 'Sedia', chairRight: 'Sedia', chairFront: 'Sedia', chairBack: 'Sedia', credenzaTowels: 'Credenza', credenzaPot: 'Credenza',
};

export function itemName(sprite: FurnitureKey): string {
  return FURNITURE_SHOP.find((e) => e.sprite === sprite)?.name ?? HOUSE_NAMES[sprite] ?? 'Mobile';
}

export type BuyResult = { ok: true; state: GameState } | { ok: false; reason: 'monetine' | 'già tuo' | 'non si colora' | 'non esiste' };

function nextUid(state: GameState, sprite: FurnitureKey): string {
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
export function tintGroup(sprite: FurnitureKey): string {
  return sprite.startsWith('chair') ? 'sedia' : sprite;
}

/** The colours she can give this kind of piece: its own, plus the ones she bought. */
export function ownedTints(state: GameState, sprite: FurnitureKey): TintId[] {
  const base = TINTABLE[sprite];
  if (!base) return [];
  const g = tintGroup(sprite);
  const bought = state.tints.filter((t) => t.startsWith(`${g}:`)).map((t) => t.slice(g.length + 1) as TintId);
  return [base, ...(Object.keys(TINTS) as TintId[]).filter((t) => t !== base && bought.includes(t))];
}

export function buyTint(state: GameState, sprite: FurnitureKey, tint: TintId): BuyResult {
  if (!TINTABLE[sprite]) return { ok: false, reason: 'non si colora' };
  if (ownedTints(state, sprite).includes(tint)) return { ok: false, reason: 'già tuo' };
  if (state.coins < TINT_PRICE) return { ok: false, reason: 'monetine' };
  return { ok: true, state: { ...state, coins: state.coins - TINT_PRICE, tints: [...state.tints, `${tintGroup(sprite)}:${tint}`] } };
}

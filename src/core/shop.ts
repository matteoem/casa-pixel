import { ROOMS } from '../world/rooms';
import type { RoomDef, RoomId } from '../world/types';
import { homeOf, placeItem, placementProblem, registerTemplate, type HomeItem, type HomeState } from './home';
import type { GameState } from './state';
import { meets, requirementFor } from './gating';
import { markNew, receivePiece } from './catalog';

/**
 * The shop sells posters (made from their stickers) and music. A bought poster is a picture
 * like any other piece of the house: it is hung in the first free wall spot below (or goes in
 * the backpack if they are all taken), and she moves it with Arreda, wherever she likes.
 * The spots are on free stretches of back wall (checked by the tests); the first ones are spots
 * she can walk up to, so a new poster can also be looked at up close.
 */
export interface PosterSlot {
  readonly id: string;
  readonly room: RoomId;
  /** back-wall column */
  readonly x: number;
  readonly label: string;
}

export const POSTER_SLOTS: readonly PosterSlot[] = [
  { id: 'salone-5', room: 'salone', x: 5, label: 'Salone, accanto all\'orologio' },
  // x 6 until the crack of the ants' museum opened there (no poster was ever hung on it); same id, other side of the window
  { id: 'cucina-6', room: 'cucina', x: 4, label: 'Cucina, accanto alla finestra' },
  { id: 'corridoio-9', room: 'corridoio', x: 9, label: 'Corridoio, verso il salone' },
  { id: 'bagno-3', room: 'bagno', x: 3, label: 'Bagno, accanto allo specchio' },
  { id: 'corridoio-2', room: 'corridoio', x: 2, label: 'Corridoio, accanto al frigo' },
  { id: 'cucina-7', room: 'cucina', x: 8, label: 'Cucina, accanto alla porta' },
  { id: 'bagno-4', room: 'bagno', x: 4, label: 'Bagno, vicino al portasciugamani' },
  { id: 'camera-3', room: 'camera', x: 3, label: 'Camera, sopra il letto' },
  { id: 'salone-1', room: 'salone', x: 1, label: 'Salone, sopra la lampada' },
  { id: 'corridoio-4', room: 'corridoio', x: 4, label: 'Corridoio, sopra le credenze' },
  { id: 'corridoio-5', room: 'corridoio', x: 5, label: 'Corridoio, sopra le credenze (2)' },
  { id: 'corridoio-6', room: 'corridoio', x: 6, label: 'Corridoio, sopra la pianta' },
];

/** Music tracks are sold too, with ids like 'music:spring'; they are never hung on a wall. */
export const isMusic = (id: string): boolean => id.startsWith('music:');

export type BuyResult =
  | { readonly ok: true; readonly state: GameState; /** where it was hung ('' music, or in the backpack) */ readonly where: string }
  | { readonly ok: false; readonly reason: 'monetine' | 'già tuo' | 'bloccato' };

/** The frame every poster hangs in; the picture inside is the poster's own. */
registerTemplate('gen:posterFrame', { layer: 'wall', dx: -2, dy: 12 });

export function posterItem(id: string): HomeItem {
  return { uid: `poster:${id}`, sprite: 'gen:posterFrame' };
}

/** Hangs a poster in the first free spot (the backpack if none): the house with it, and where. */
function hang(home: HomeState, id: string): { home: HomeState; where: string } {
  const item = posterItem(id);
  for (const slot of POSTER_SLOTS) {
    const def = ROOMS[slot.room] as RoomDef | undefined;
    if (def && placementProblem(def, home, item, slot.x, 0, ROOMS) === null) return { home: placeItem(home, item, slot.room, slot.x, 0), where: slot.label };
  }
  return { home: { ...home, backpack: [...home.backpack, item] }, where: '' };
}

/** Where a poster is: on a wall, in the backpack, or nowhere (not hers, or music). */
export function posterWhere(state: GameState, id: string): { room: RoomId; x: number } | 'zaino' | null {
  const home = homeOf(state.home, ROOMS);
  const uid = posterItem(id).uid;
  const on = home.placed.find((p) => p.uid === uid);
  if (on) return { room: on.room, x: on.x };
  return home.backpack.some((b) => b.uid === uid) ? 'zaino' : null;
}

/** A poster given (his present, a friend's framed photo): hers, in the backpack; she hangs it where she likes. */
export function givePoster(state: GameState, id: string): { state: GameState } {
  if (state.owned.includes(id)) return { state };
  return { state: receivePiece({ ...state, owned: [...state.owned, id] }, posterItem(id)) };
}

export function buy(state: GameState, item: { readonly id: string; readonly price: number }): BuyResult {
  if (state.owned.includes(item.id)) return { ok: false, reason: 'già tuo' };
  if (!meets(state, requirementFor('poster', item.price))) return { ok: false, reason: 'bloccato' };
  if (state.coins < item.price) return { ok: false, reason: 'monetine' };
  const paid = { ...state, coins: state.coins - item.price, owned: [...state.owned, item.id] };
  if (isMusic(item.id)) return { ok: true, where: '', state: paid };
  const h = hang(homeOf(state.home, ROOMS), item.id);
  // no free wall: it waits in the backpack, new
  const bought = { ...paid, home: h.home };
  return { ok: true, where: h.where, state: h.where ? bought : markNew(bought, posterItem(item.id).uid) };
}

/**
 * Posters he gives her (`gift`): they arrive already hers, hung in the first free spot, once.
 * Wherever she puts them afterwards, they stay.
 */
export function receiveGifts(
  state: GameState,
  items: readonly { readonly id: string; readonly gift?: boolean }[],
): { state: GameState; newly: string[] } {
  const newly = items.filter((i) => i.gift && !state.owned.includes(i.id)).map((i) => i.id);
  if (!newly.length) return { state, newly };
  // in the backpack, like every present: she decides where it goes
  let s = state;
  for (const id of newly) s = givePoster(s, id).state;
  return { state: s, newly };
}

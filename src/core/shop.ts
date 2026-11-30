import type { RoomId } from '../world/types';
import type { GameState } from './state';

/**
 * The shop sells posters (made from their stickers) and music. A bought poster is hung in the
 * first free wall spot; she can then move it anywhere (from the phone) or take it down.
 * Spots are on free stretches of back wall (checked by the tests); the first ones are spots she
 * can walk up to, so a new poster can also be looked at up close.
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
  { id: 'cucina-6', room: 'cucina', x: 6, label: 'Cucina, accanto alla finestra' },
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
  | { readonly ok: true; readonly state: GameState; /** '' when not hung (music, or walls full) */ readonly slot: string }
  | { readonly ok: false; readonly reason: 'monetine' | 'già tuo' };

export function buy(state: GameState, item: { readonly id: string; readonly price: number }): BuyResult {
  if (state.owned.includes(item.id)) return { ok: false, reason: 'già tuo' };
  if (state.coins < item.price) return { ok: false, reason: 'monetine' };
  const free = isMusic(item.id) ? undefined : POSTER_SLOTS.find((s) => !state.placed[s.id]);
  const slot = free?.id ?? '';
  return {
    ok: true,
    slot,
    state: {
      ...state,
      coins: state.coins - item.price,
      owned: [...state.owned, item.id],
      placed: slot ? { ...state.placed, [slot]: item.id } : state.placed,
    },
  };
}

export function posterSlotOf(state: GameState, posterId: string): string | null {
  return Object.entries(state.placed).find(([, id]) => id === posterId)?.[0] ?? null;
}

/**
 * Hangs `posterId` in `slotId` (null = take it down). If the spot is taken, the two posters swap
 * (the other one goes where this one was, or comes down if this one was not hung).
 */
export function movePoster(state: GameState, posterId: string, slotId: string | null): GameState {
  if (!state.owned.includes(posterId) || isMusic(posterId)) return state;
  const placed: Record<string, string> = { ...state.placed };
  const from = posterSlotOf(state, posterId);
  if (from) delete placed[from];
  if (slotId) {
    const other = placed[slotId];
    if (other && from) placed[from] = other;
    placed[slotId] = posterId;
  }
  return { ...state, placed };
}

/**
 * Posters he gives her (`gift`): they arrive already hers, hung in the first free spot, once.
 * If she takes one down or moves it, it stays where she put it.
 */
export function receiveGifts(
  state: GameState,
  items: readonly { readonly id: string; readonly gift?: boolean }[],
): { state: GameState; newly: string[] } {
  const newly = items.filter((i) => i.gift && !state.owned.includes(i.id)).map((i) => i.id);
  if (!newly.length) return { state, newly };
  let s: GameState = state;
  for (const id of newly) {
    const free = POSTER_SLOTS.find((slot) => !s.placed[slot.id]);
    s = { ...s, owned: [...s.owned, id], placed: free ? { ...s.placed, [free.id]: id } : s.placed };
  }
  return { state: s, newly };
}

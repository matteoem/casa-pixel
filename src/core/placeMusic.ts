import type { GameState } from './state';

/**
 * The music of the places (decided 4/12): the lake, the museum's atrium and its two halls have
 * their own track; the house plays Home. In Settings › Brano she picks "Musica dei luoghi" (every
 * place its own) or one track, which then plays everywhere. A place track goes on sale in the
 * shop once she has heard it there (state.musicHeard).
 */

/** her choice "every place its own" (stored as the track id in the audio settings) */
export const PLACES = 'luoghi';

/** room id -> the track of that place; every other room plays Home */
const PLACE_TRACKS: Readonly<Record<string, string>> = {
  lago: 'lago',
  // the Deep Waters: the lake's track (8/12)
  abissi: 'lago',
  // the Island and the Prato Alto: the lake's too, until they have their own (8/12)
  isola: 'lago',
  prato: 'lago',
  museo: 'atrio',
  museoPesci: 'museo',
  museoInsetti: 'museo',
};

const placeTrack = (room: string): string | undefined => PLACE_TRACKS[room];

/** What plays in this room, given her choice (PLACES or a track id) and what she owns. */
export function trackFor(room: string, choice: string, owns: (id: string) => boolean): string {
  if (choice !== PLACES && owns(choice)) return choice;
  return placeTrack(room) ?? 'home';
}

/** In this room she hears its track: remembered once (the shop then sells it). */
export function hearTrack(state: GameState, room: string): GameState {
  const id = placeTrack(room);
  if (!id || state.musicHeard.includes(id)) return state;
  return { ...state, musicHeard: [...state.musicHeard, id] };
}

/** A track in the shop: a place track only once heard; the others always (their own gating aside). */
export function onSale(track: { readonly id: string; readonly place?: boolean }, state: GameState): boolean {
  return !track.place || state.musicHeard.includes(track.id);
}

import { canArrange, type HomeItem } from '../core/home';
import { services } from '../services';
import { think } from '../ui/overlays';
import type { RoomId } from '../world/types';

/**
 * Starts the arrange mode in the room she is in (optionally with a piece from the backpack in
 * hand) and resolves when she is done. The house scene registers how to do it.
 */
type Launcher = (item?: HomeItem) => Promise<void>;
let launcher: Launcher | null = null;

export function setArrangeLauncher(l: Launcher): void {
  launcher = l;
}

/** Which room she is in (the house scene tells). */
let roomGetter: () => RoomId | null = () => null;
export function setRoomGetter(g: () => RoomId | null): void {
  roomGetter = g;
}
export function currentRoom(): RoomId | null {
  return roomGetter();
}

/** Only at home and in the queen's guest room (core/home.ts canArrange): elsewhere she says so. */
export function arrange(item?: HomeItem): Promise<void> {
  const room = roomGetter();
  if (room && !canArrange(room)) {
    const { hud, modals } = services();
    return think(hud, modals, ['Qui non è casa mia: i mobili li sistemo a casa.']);
  }
  return launcher ? launcher(item) : Promise.resolve();
}

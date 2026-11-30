import type { HomeItem } from '../core/home';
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

export function arrange(item?: HomeItem): Promise<void> {
  return launcher ? launcher(item) : Promise.resolve();
}

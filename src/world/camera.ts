/**
 * The camera of a room. A room as small as the screen sits still in the middle of it (the house);
 * a bigger room (the lake, the museum halls) scrolls with her, never past its edges.
 */

interface Size {
  readonly w: number;
  readonly h: number;
}

/** Where a room's top-left tile goes inside its screen region, in tiles: centred on a small side, 0 on a big one. */
export function roomOrigin(room: Size, screen: Size): { x: number; y: number } {
  return { x: Math.max(0, Math.floor((screen.w - room.w) / 2)), y: Math.max(0, Math.floor((screen.h - room.h) / 2)) };
}

/** The camera's scroll inside the room's region (px), for her standing at `at` (px from the room's corner). */
export function cameraFor(room: Size, screen: Size, at: { readonly x: number; readonly y: number }): { x: number; y: number } {
  const axis = (size: number, view: number, p: number) => (size <= view ? 0 : Math.round(Math.min(size - view, Math.max(0, p - view / 2))));
  return { x: axis(room.w, screen.w, at.x), y: axis(room.h, screen.h, at.y) };
}


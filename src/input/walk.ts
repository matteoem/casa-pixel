import type { Dir } from './input';

/**
 * Turning or walking, from the direction held (the Game Boy RPGs): a short tap towards another
 * direction only turns her on the spot (to face an insect, a piece of furniture); holding it a
 * moment longer, she walks. Towards where she already looks she walks at once, and while she is
 * walking a change of direction does not stop her. Pure: the scene reads it when she is still.
 */
export const TURN_HOLD_MS = 110;

export interface Hold {
  /** the direction held at the last read */
  readonly dir: Dir | null;
  /** since when it is held */
  readonly since: number;
  /** she is walking with this press (no pause to turn) */
  readonly walked: boolean;
}

export const REST: Hold = { dir: null, since: 0, walked: false };

export function nextMove(h: Hold, dir: Dir | null, facing: Dir, now: number): { hold: Hold; act: 'none' | 'turn' | 'step' } {
  if (!dir) return { hold: REST, act: 'none' };
  if (dir !== h.dir) {
    // a new press, or another direction while still holding
    if (h.walked || dir === facing) return { hold: { dir, since: now, walked: true }, act: 'step' };
    return { hold: { dir, since: now, walked: false }, act: 'turn' };
  }
  if (h.walked || now - h.since >= TURN_HOLD_MS) return { hold: { ...h, walked: true }, act: 'step' };
  return { hold: h, act: 'none' };
}

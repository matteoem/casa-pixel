import { adventToday } from './advent';
import { specialsView } from './ornaments';
import type { GameState } from './state';
import { dueStreakRewards } from './streak';
import { dayKey } from './time';

/**
 * What she earned and has not collected yet: the gift that wobbles on screen until she opens it.
 * Only things earned (quizzes, schede, the streak), never just for coming in.
 */
export type Collectable =
  | { readonly kind: 'advent' }
  | { readonly kind: 'tree' }
  | { readonly kind: 'special' }
  | { readonly kind: 'stamp' }
  | { readonly kind: 'streak'; readonly days: number };

/** `photos`: the photo balls in the sealed content (a photo left after the 24th waits for a full day). */
export function toCollect(state: GameState, now: Date, photos: readonly string[] = []): Collectable[] {
  const today = dayKey(now);
  const out: Collectable[] = [];
  if (adventToday(state, now).status === 'ready') out.push({ kind: 'advent' });
  const sp = specialsView(state, now, photos);
  if (sp.tree === 'ready') out.push({ kind: 'tree' });
  if (sp.days.includes('ready') || sp.leftover === 'ready') out.push({ kind: 'special' });
  if (state.streakDays.includes(today) && state.stampSeen !== today) out.push({ kind: 'stamp' });
  for (const days of dueStreakRewards(state, now)) out.push({ kind: 'streak', days });
  return out;
}

/** The stamp of today's full day, seen on the Calendar. */
export function markStampSeen(state: GameState, now: Date): GameState {
  const today = dayKey(now);
  return state.stampSeen === today ? state : { ...state, stampSeen: today };
}

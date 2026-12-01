import { adventToday } from './advent';
import type { GameState } from './state';
import { dueStreakRewards } from './streak';
import { dayKey } from './time';

/**
 * What she earned and has not collected yet: the gift that wobbles on screen until she opens it.
 * Only things earned (quizzes, schede, the streak), never just for coming in.
 */
export type Collectable = { readonly kind: 'advent' } | { readonly kind: 'stamp' } | { readonly kind: 'streak'; readonly days: number };

export function toCollect(state: GameState, now: Date): Collectable[] {
  const today = dayKey(now);
  const out: Collectable[] = [];
  if (adventToday(state, now).status === 'ready') out.push({ kind: 'advent' });
  if (state.streakDays.includes(today) && state.stampSeen !== today) out.push({ kind: 'stamp' });
  for (const days of dueStreakRewards(state, now)) out.push({ kind: 'streak', days });
  return out;
}

/** The stamp of today's full day, seen on the Calendar. */
export function markStampSeen(state: GameState, now: Date): GameState {
  const today = dayKey(now);
  return state.stampSeen === today ? state : { ...state, stampSeen: today };
}

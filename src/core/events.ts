import { schedeToday, type GameState } from './state';
import { dayKey, dayNumber, isWeekend } from './time';

/**
 * Rare events: at most one a day, chosen in a fixed way for each date, and only once the
 * scheda of the day is done, so an event never becomes an excuse to skip it.
 */
export type EventId = 'amica' | 'aperitivo' | 'spesa';

export const EVENT_REWARD: Record<EventId, { xp: number; coins: number }> = {
  amica: { xp: 10, coins: 5 },
  aperitivo: { xp: 15, coins: 6 },
  spesa: { xp: 10, coins: 4 },
};

function hash(n: number): number {
  let h = Math.imul(n ^ 0x51ed270b, 0x2c1b3c6d);
  h ^= h >>> 12;
  h = Math.imul(h, 0x297a2d39);
  return (h ^ (h >>> 15)) >>> 0;
}

/** About one day in three has an event; the aperitif only on weekdays. */
export function eventForDay(day: string, weekend: boolean): EventId | null {
  const h = hash(dayNumber(day));
  if (h % 100 >= 35) return null;
  // the friend's visit is a real one now (visits.ts): 'amica' stays a known id, out of the draw
  const pool: EventId[] = weekend ? ['spesa'] : ['aperitivo', 'spesa'];
  return pool[Math.floor(h / 100) % pool.length] ?? null;
}

/** The event to run now, if any: once per game day (`now`), after today's real scheda (`realNow`). */
export function eventDue(state: GameState, now: Date, realNow: Date = now): EventId | null {
  const day = dayKey(now);
  if (state.lastEventDay === day) return null;
  if (schedeToday(state, realNow) === 0) return null;
  return eventForDay(day, isWeekend(now));
}

export function markEvent(state: GameState, ev: EventId, now: Date): GameState {
  const r = EVENT_REWARD[ev];
  return { ...state, xp: state.xp + r.xp, coins: state.coins + r.coins, lastEventDay: dayKey(now) };
}

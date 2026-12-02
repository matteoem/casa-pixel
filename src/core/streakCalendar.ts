import type { PieceSprite } from '../art/furniture';
import type { GameState } from './state';
import { STREAK_REWARDS, streakHistory, type DayMark } from './streak';
import { dayKey, dayNumber } from './time';

/**
 * The Calendar app: the month at a glance. Every day says how it went (done, saved by a joker,
 * missed) and the prizes wait as gift boxes on the days she would reach them: the next one
 * shown, the others a surprise, the 30 days the big one. In December the advent boxes too.
 */
export type CellMark = DayMark | 'today' | 'future' | 'none';

export type Gift =
  | { readonly kind: 'streak'; readonly days: number; readonly name: string; readonly sprite: PieceSprite | null; readonly revealed: boolean; readonly claimed: boolean; readonly ready: boolean; readonly big: boolean }
  | { readonly kind: 'advent'; readonly n: number; readonly opened: boolean };

export interface CalendarCell {
  readonly key: string;
  readonly day: number;
  readonly mark: CellMark;
  readonly gift: Gift | null;
}

export interface MonthView {
  readonly year: number;
  readonly month: number;
  /** empty cells before the 1st (Monday first) */
  readonly offset: number;
  readonly cells: readonly CalendarCell[];
  readonly canPrev: boolean;
  readonly canNext: boolean;
}

const keyOf = (n: number) => new Date(n * 86400000).toISOString().slice(0, 10);
const monthIndex = (key: string) => Number(key.slice(0, 4)) * 12 + Number(key.slice(5, 7)) - 1;

export function monthView(state: GameState, year: number, month: number, now: Date): MonthView {
  const today = dayKey(now);
  const t = dayNumber(today);
  const h = streakHistory(state.streakDays, today, state.jokerGifts);

  // the streak prizes, on the day each was won or would be won
  const gifts = new Map<number, Gift>();
  const last = STREAK_REWARDS[STREAK_REWARDS.length - 1];
  let revealed = false;
  for (const r of STREAK_REWARDS) {
    const won = h.reached.get(r.days);
    const at = won ?? t + (r.days - h.current) - (h.doneToday ? 0 : 1);
    // collected (a parcel went out), reached and waiting on the calendar, or still to reach
    const claimed = state.streakRewards.includes(r.days);
    const ready = won !== undefined && !claimed;
    const show = won === undefined && !revealed;
    if (show) revealed = true;
    gifts.set(at, { kind: 'streak', days: r.days, name: r.name, sprite: r.sprite, revealed: won !== undefined || show, claimed, ready, big: r === last });
  }

  const count = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const first = dayNumber(`${year}-${String(month + 1).padStart(2, '0')}-01`);
  const cells: CalendarCell[] = [];
  for (let i = 0; i < count; i++) {
    const n = first + i;
    const key = keyOf(n);
    const mark: CellMark = n > t ? 'future' : n === t ? (h.doneToday ? 'done' : 'today') : (h.marks.get(n) ?? 'none');
    const advent: Gift | null = month === 11 && i < 24 ? { kind: 'advent', n: i + 1, opened: state.advent.includes(key) } : null;
    cells.push({ key, day: i + 1, mark, gift: gifts.get(n) ?? advent });
  }

  // from the month she started to the month of the last prize still to come
  const seen = [...state.streakDays, ...Object.keys(state.quizDays), ...state.schede.map((s) => s.day), today];
  const start = Math.min(...seen.map(monthIndex));
  const future = [...gifts.entries()].filter(([, g]) => g.kind === 'streak' && !g.claimed && !g.ready).map(([n]) => monthIndex(keyOf(n)));
  const end = Math.max(monthIndex(today), ...future);
  const here = year * 12 + month;
  const weekday = new Date(Date.UTC(year, month, 1)).getUTCDay();
  return { year, month, offset: (weekday + 6) % 7, cells, canPrev: here > start, canNext: here < end };
}

/** The next prize of the streak: in how many days (doing today too), or null when all are won. */
export function nextPrize(state: GameState, now: Date): { days: number; name: string; inDays: number; big: boolean } | null {
  const today = dayKey(now);
  const h = streakHistory(state.streakDays, today, state.jokerGifts);
  const r = STREAK_REWARDS.find((x) => !h.reached.has(x.days));
  if (!r) return null;
  const inDays = r.days - h.current - (h.doneToday ? 0 : 1);
  return { days: r.days, name: r.name, inDays, big: r === STREAK_REWARDS[STREAK_REWARDS.length - 1] };
}

/** The day the first prize still to collect was won (the calendar opens on its month), or null. */
export function firstReadyPrizeDay(state: GameState, now: Date): string | null {
  const h = streakHistory(state.streakDays, dayKey(now), state.jokerGifts);
  const r = STREAK_REWARDS.find((x) => h.reached.has(x.days) && !state.streakRewards.includes(x.days));
  return r ? keyOf(h.reached.get(r.days) as number) : null;
}

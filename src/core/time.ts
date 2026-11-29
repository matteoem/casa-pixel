/**
 * Game time. The game day changes at 4:00, so a scheda done at 1:00 still counts for "last night".
 * Evening starts at 18:00 (when she is back from work).
 */
export const DAY_START_HOUR = 4;
export const EVENING_HOUR = 18;

export type PartOfDay = 'mattina' | 'pomeriggio' | 'sera';

/** The calendar date this moment belongs to, in game terms. */
export function gameDate(now: Date): Date {
  const d = new Date(now.getTime());
  if (d.getHours() < DAY_START_HOUR) d.setDate(d.getDate() - 1);
  d.setHours(12, 0, 0, 0);
  return d;
}

/** 'YYYY-MM-DD' of the game day. */
export function dayKey(now: Date): string {
  const d = gameDate(now);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

export function isWeekend(now: Date): boolean {
  const wd = gameDate(now).getDay();
  return wd === 0 || wd === 6;
}

export function partOfDay(now: Date): PartOfDay {
  const h = now.getHours();
  if (h >= EVENING_HOUR || h < DAY_START_HOUR) return 'sera';
  if (h < 12) return 'mattina';
  return 'pomeriggio';
}

/** Consecutive integer for a day key (days since 1970-01-01, timezone-independent). */
export function dayNumber(key: string): number {
  const [y, m, d] = key.split('-').map(Number) as [number, number, number];
  return Math.round(Date.UTC(y, m - 1, d) / 86400000);
}

/** Minutes since midnight for 'HH:MM'; times before the day start count as the next morning. */
export function minutesOf(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number) as [number, number];
  const raw = h * 60 + m;
  return h < DAY_START_HOUR ? raw + 24 * 60 : raw;
}

/** Minutes since midnight of the game day's start, continuing past midnight (1:00 -> 25*60). */
export function gameMinutes(now: Date): number {
  const raw = now.getHours() * 60 + now.getMinutes();
  return now.getHours() < DAY_START_HOUR ? raw + 24 * 60 : raw;
}

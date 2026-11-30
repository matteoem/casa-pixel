import type { PieceSprite } from '../art/furniture';
import { newUid, registerPiece } from './catalog';
import type { Template } from './home';
import type { GameState } from './state';
import { dayKey, dayNumber } from './time';

/**
 * Days in a row with the day's 10 quizzes. Every 7 days done earn a joker (at most 2 kept),
 * that covers one missed day by itself, like a streak freeze. Computed from the days she
 * completed, so nothing else has to be saved.
 */
export const JOKER_EVERY = 7;
export const JOKER_MAX = 2;

export interface Streak {
  readonly current: number;
  readonly best: number;
  readonly jokers: number;
  readonly doneToday: boolean;
}

export function streakOf(days: readonly string[], today: string): Streak {
  const done = new Set(days.map(dayNumber));
  const t = dayNumber(today);
  if (!done.size) return { current: 0, best: 0, jokers: 0, doneToday: false };
  let current = 0;
  let best = 0;
  let jokers = 0;
  let earning = 0;
  for (let d = Math.min(...done); d <= t; d++) {
    if (done.has(d)) {
      current++;
      earning++;
      if (earning === JOKER_EVERY) {
        jokers = Math.min(JOKER_MAX, jokers + 1);
        earning = 0;
      }
    } else if (d === t) {
      // today is not over yet
    } else if (current > 0 && jokers > 0) {
      jokers--;
    } else {
      current = 0;
      earning = 0;
    }
    best = Math.max(best, current);
  }
  return { current, best, jokers, doneToday: done.has(t) };
}

/** Unique pieces for the milestones (not for sale); null: the surprise still to be decided. */
export interface StreakReward {
  readonly days: number;
  readonly sprite: PieceSprite | null;
  readonly name: string;
}

export const STREAK_REWARDS: readonly StreakReward[] = [
  { days: 2, sprite: 'gen:crystalSmall', name: 'Cristallo rosa' },
  { days: 5, sprite: 'gen:crystalBig', name: 'Cristalli azzurri' },
  { days: 7, sprite: 'gen:brazier', name: 'Braciere di cristallo' },
  { days: 10, sprite: 'gen:banner', name: 'Stendardo con la stella' },
  { days: 14, sprite: 'gen:pedestal', name: 'Piedistallo di cristallo' },
  { days: 21, sprite: 'gen:displayCase', name: 'Teca di vetro' },
  { days: 30, sprite: null, name: 'Una sorpresa speciale' },
];

const TEMPLATES: Record<string, Template> = {
  'gen:crystalSmall': { layer: 'surface', interact: 'cristallo', light: { r: 16, cx: 6, cy: 6 } },
  'gen:crystalBig': { interact: 'cristallo', light: { r: 28, cx: 8, cy: 10 } },
  'gen:brazier': { interact: 'braciere', light: { r: 40, cx: 8, cy: 8 } },
  'gen:banner': { layer: 'wall', dy: 4, interact: 'stendardo' },
  'gen:pedestal': { interact: 'piedistallo', surface: { dy: -16 } },
  'gen:displayCase': { interact: 'teca', surface: { dy: -20 } },
};
for (const r of STREAK_REWARDS) if (r.sprite) registerPiece(r.sprite, r.name, TEMPLATES[r.sprite] ?? {});

/** Milestones reached and not yet rewarded: their pieces go out as parcels (once). */
export function claimStreakRewards(state: GameState, now: Date): { state: GameState; newly: number[] } {
  const { best } = streakOf(state.streakDays, dayKey(now));
  const due = STREAK_REWARDS.filter((r) => r.days <= best && !state.streakRewards.includes(r.days));
  if (!due.length) return { state, newly: [] };
  let s = state;
  for (const r of due) {
    if (r.sprite) s = { ...s, parcels: [...s.parcels, { uid: newUid(s, r.sprite), sprite: r.sprite }] };
    s = { ...s, streakRewards: [...s.streakRewards, r.days] };
  }
  return { state: s, newly: due.map((r) => r.days) };
}

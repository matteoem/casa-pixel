import type { PieceSprite } from '../art/furniture';
import { newUid, receivePiece, registerPiece } from './catalog';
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

/** How each day went since the first one done: done, saved by a joker, or missed. */
export type DayMark = 'done' | 'joker' | 'missed';

interface Walk extends Streak {
  /** day number -> how it went (today only when done) */
  readonly marks: ReadonlyMap<number, DayMark>;
  /** the day number on which the best streak first reached each length */
  readonly reached: ReadonlyMap<number, number>;
}

function walk(days: readonly string[], today: string): Walk {
  const done = new Set(days.map(dayNumber));
  const t = dayNumber(today);
  const marks = new Map<number, DayMark>();
  const reached = new Map<number, number>();
  if (!done.size) return { current: 0, best: 0, jokers: 0, doneToday: false, marks, reached };
  let current = 0;
  let best = 0;
  let jokers = 0;
  let earning = 0;
  for (let d = Math.min(...done); d <= t; d++) {
    if (done.has(d)) {
      current++;
      earning++;
      marks.set(d, 'done');
      if (earning === JOKER_EVERY) {
        jokers = Math.min(JOKER_MAX, jokers + 1);
        earning = 0;
      }
    } else if (d === t) {
      // today is not over yet
    } else if (current > 0 && jokers > 0) {
      jokers--;
      marks.set(d, 'joker');
    } else {
      current = 0;
      earning = 0;
      marks.set(d, 'missed');
    }
    if (current > best) {
      best = current;
      reached.set(best, d);
    }
  }
  return { current, best, jokers, doneToday: done.has(t), marks, reached };
}

export function streakOf(days: readonly string[], today: string): Streak {
  const { current, best, jokers, doneToday } = walk(days, today);
  return { current, best, jokers, doneToday };
}

/** The streak with the story of every day (for the calendar). */
export function streakHistory(days: readonly string[], today: string): Walk {
  return walk(days, today);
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

/** Milestones reached whose prize she has not collected yet (from the Calendar). */
export function dueStreakRewards(state: GameState, now: Date): number[] {
  const { best } = streakOf(state.streakDays, dayKey(now));
  return STREAK_REWARDS.filter((r) => r.days <= best && !state.streakRewards.includes(r.days)).map((r) => r.days);
}

/** Collects one prize reached: its piece goes out as a parcel. Null if not due. */
export function claimStreakReward(state: GameState, days: number, now: Date): { state: GameState; reward: StreakReward } | null {
  const r = STREAK_REWARDS.find((x) => x.days === days);
  if (!r || !dueStreakRewards(state, now).includes(days)) return null;
  // opened right there on the Calendar: straight into the backpack
  const s = r.sprite ? receivePiece(state, { uid: newUid(state, r.sprite), sprite: r.sprite }) : state;
  return { reward: r, state: { ...s, streakRewards: [...state.streakRewards, r.days] } };
}

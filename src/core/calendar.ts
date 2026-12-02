import { CHORE_REWARD } from './economy';
import { applyChore, todaysQuests, type GameState } from './state';
import { dayKey } from './time';

/**
 * The game's own clock: day 1, 2, 3… each split in three phases that move on by playing.
 *   mattina --(lunch)--> pomeriggio --(dinner)--> sera --(sleep)--> next day's mattina
 * Sleeping is capped at MAX_DAYS_PER_REAL_DAY new days per real day, so the game stays a daily
 * habit (and daily rewards can't be farmed). The official scheda, the limited rewards and his
 * messages keep following the real date.
 */
export type Phase = 'mattina' | 'pomeriggio' | 'sera';
export type Meal = 'pranzo' | 'cena';

export interface Calendar {
  readonly day: number;
  readonly phase: Phase;
  /** real day key on which game days were last started, and how many */
  readonly realDay: string;
  readonly startedOnRealDay: number;
}

export const MAX_DAYS_PER_REAL_DAY = 2;
export const PHASE_LABEL: Record<Phase, string> = { mattina: 'Mattina', pomeriggio: 'Pomeriggio', sera: 'Sera' };
const PHASE_HOUR: Record<Phase, number> = { mattina: 10, pomeriggio: 16, sera: 21 };

export function newCalendar(): Calendar {
  return { day: 1, phase: 'mattina', realDay: '', startedOnRealDay: 0 };
}

/**
 * A date standing for the current game day (day 1 = Monday 3 January 2000) at the phase's
 * hour: day-based logic (chores, dirt, events) and the light use it like a real date.
 */
export function gameNowOf(cal: Calendar): Date {
  return new Date(2000, 0, 2 + cal.day, PHASE_HOUR[cal.phase], 0, 0);
}

export function mealDue(cal: Calendar): Meal | null {
  return cal.phase === 'mattina' ? 'pranzo' : cal.phase === 'pomeriggio' ? 'cena' : null;
}

/** Eating the meal of the phase moves the day on (anything else changes nothing). */
export function eatMeal(state: GameState, meal: Meal): GameState {
  if (mealDue(state.calendar) !== meal) return state;
  const phase: Phase = meal === 'pranzo' ? 'pomeriggio' : 'sera';
  return { ...state, calendar: { ...state.calendar, phase } };
}

export type SleepResult = { readonly ok: 'ok' | 'not-yet' | 'tired'; readonly state: GameState };

export function sleep(state: GameState, realNow: Date): SleepResult {
  const cal = state.calendar;
  if (cal.phase !== 'sera') return { ok: 'not-yet', state };
  const today = dayKey(realNow);
  const started = cal.realDay === today ? cal.startedOnRealDay : 0;
  if (started >= MAX_DAYS_PER_REAL_DAY) return { ok: 'tired', state };
  return {
    ok: 'ok',
    state: { ...state, calendar: { day: cal.day + 1, phase: 'mattina', realDay: today, startedOnRealDay: started + 1 } },
  };
}

/** Quiz answers given today (game day), for the "10 quiz" quest. */
export function quizToday(state: GameState): number {
  return state.quizCount.day === state.calendar.day ? state.quizCount.count : 0;
}

export function addQuizAnswers(state: GameState, n: number): GameState {
  return { ...state, quizCount: { day: state.calendar.day, count: quizToday(state) + n } };
}

/** "Cucino veloce": the meal of the phase without the minigame (same reward, no stars). */
export function quickMeal(state: GameState, meal: Meal): { state: GameState; reward: { xp: number; coins: number } | null } {
  if (mealDue(state.calendar) !== meal) return { state, reward: null };
  const reward = { ...CHORE_REWARD };
  return { state: eatMeal({ ...state, xp: state.xp + reward.xp, coins: state.coins + reward.coins }, meal), reward };
}

/** Calling him (the phone, at any time of the game day): a little reward once per game day. */
export const CALL_REWARD = { xp: 5, coins: 2 } as const;

export function callHim(state: GameState, gameNow: Date): { state: GameState; reward: { xp: number; coins: number } | null } {
  if (state.calledDay === state.calendar.day) return { state, reward: null };
  let s: GameState = { ...state, calledDay: state.calendar.day, xp: state.xp + CALL_REWARD.xp, coins: state.coins + CALL_REWARD.coins };
  if (todaysQuests(gameNow).some((q) => q.id === 'chiama')) s = applyChore(s, 'chiama', gameNow).state;
  return { state: s, reward: { ...CALL_REWARD } };
}

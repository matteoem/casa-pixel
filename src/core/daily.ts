import { isFullDay, quizzesOn, type GameState } from './state';
import { dayKey, dayNumber } from './time';

/**
 * Her own goal as a player, on real days: the 10 quizzes and a scheda. When she stays away the
 * house shows it (Tamagotchi style): plants droop, dust, a slower and hungry character, and
 * after two days the fresh food goes off. Doing today's goal makes everything fine again.
 */
export interface DayGoal {
  readonly quizzes: number;
  readonly scheda: boolean;
  readonly done: boolean;
}

export function todayGoal(state: GameState, now: Date): DayGoal {
  const day = dayKey(now);
  return { quizzes: quizzesOn(state, day), scheda: state.schede.some((s) => s.day === day), done: isFullDay(state, day) || state.streakDays.includes(day) };
}

/** The day she counts from: the last full day, or the day before she first played. */
function anchorOf(state: GameState, today: number): number | null {
  const full = state.streakDays.map(dayNumber).filter((d) => d < today);
  if (full.length) return Math.max(...full);
  const seen = [...Object.keys(state.quizDays), ...state.schede.map((s) => s.day)].map(dayNumber);
  return seen.length ? Math.min(...seen) - 1 : null;
}

/** Real days missed since the last full one (today not included: it is not over yet). */
export function missedDays(state: GameState, now: Date): number {
  const today = dayNumber(dayKey(now));
  const anchor = anchorOf(state, today);
  return anchor === null ? 0 : Math.max(0, today - anchor - 1);
}

export type Neglect = 0 | 1 | 2 | 3;

/** How sad the house is: one step per day missed (at most 3); 0 as soon as today is done. */
export function neglectOf(state: GameState, now: Date): Neglect {
  if (todayGoal(state, now).done) return 0;
  return Math.min(3, missedDays(state, now)) as Neglect;
}

/**
 * The fresh food goes off: `spoilsAt` says after how many days missed each ingredient spoils
 * (2: meat, fish, fresh dairy; 3: the rest of the fresh food; missing: the cupboard, never).
 * Once per absence and level, so food bought afterwards is safe until the next step.
 */
export function spoil(state: GameState, now: Date, spoilsAt: Readonly<Record<string, number>>): { state: GameState; lost: string[] } {
  const level = neglectOf(state, now);
  if (level < 2) return { state, lost: [] };
  const mark = `${anchorOf(state, dayNumber(dayKey(now)))}:${level}`;
  if (state.spoiledMark === mark) return { state, lost: [] };
  const pantry: Record<string, number> = {};
  const lost: string[] = [];
  for (const [id, n] of Object.entries(state.pantry)) {
    const after = spoilsAt[id];
    if (after !== undefined && after <= level && n > 0) lost.push(id);
    else pantry[id] = n;
  }
  return { state: { ...state, pantry, spoiledMark: mark }, lost };
}

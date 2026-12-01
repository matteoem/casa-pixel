import type { ChapterTally, Grade } from './exam';
import { applyMinigame } from './quiz';
import type { Chapter } from './quizBank';
import { markFullDay, type GameState } from './state';
import { dayKey, dayNumber } from './time';

/** Chapter stats look at the last 30 days: what she got wrong a month ago no longer says much. */
export const STATS_DAYS = 30;
/** A chapter enters the ranking only after this many answers (1 wrong out of 1 is not "100%"). */
export const MIN_ANSWERS = 8;
const TREND = 10;

/** The in-game scheda helps, the official one counts: so it is worth less than any official one. */
export function examReward(passed: boolean): { xp: number; coins: number } {
  return passed ? { xp: 35, coins: 12 } : { xp: 25, coins: 8 };
}

/** Adds the answers to today's tallies and forgets the days outside the window. */
function rightIn(quizDays: GameState['quizDays']): Record<string, number> {
  const right: Record<string, number> = {};
  for (const tallies of Object.values(quizDays)) for (const [chapter, [answered, wrong]] of Object.entries(tallies)) right[chapter] = (right[chapter] ?? 0) + answered - wrong;
  return right;
}

export function recordAnswers(state: GameState, byChapter: Grade['byChapter'], now: Date): GameState {
  const day = dayKey(now);
  const today = dayNumber(day);
  // right answers per chapter, kept for ever: the first time it starts from the days still kept
  const right: Record<string, number> = { ...(state.chapterRight ?? rightIn(state.quizDays)) };
  for (const [chapter, t] of Object.entries(byChapter)) right[chapter] = (right[chapter] ?? 0) + t.answered - t.wrong;
  const days: Record<string, Record<string, readonly [number, number]>> = {};
  for (const [d, tallies] of Object.entries(state.quizDays)) if (today - dayNumber(d) < STATS_DAYS) days[d] = { ...tallies };
  const bucket = days[day] ?? {};
  for (const [chapter, t] of Object.entries(byChapter)) {
    const [answered, wrong] = bucket[chapter] ?? [0, 0];
    bucket[chapter] = [answered + t.answered, wrong + t.wrong];
  }
  days[day] = bucket;
  const added = Object.values(byChapter).reduce((n, t) => n + t.answered, 0);
  // the streak: the real day counts once it is full (the 10 quizzes and a scheda)
  return markFullDay({ ...state, quizDays: days, quizTotal: (state.quizTotal ?? 0) + added, chapterRight: right }, day);
}

export function applyExam(state: GameState, grade: Grade, now: Date): { state: GameState; reward: { xp: number; coins: number } | null } {
  const day = dayKey(now);
  let s = recordAnswers(state, grade.byChapter, now);
  s = { ...s, exams: [...s.exams, { day, errors: grade.errors, at: now.toISOString() }] };
  if (state.lastExamDay === day) return { state: s, reward: null };
  const reward = examReward(grade.passed);
  return { state: { ...s, xp: s.xp + reward.xp, coins: s.coins + reward.coins, lastExamDay: day }, reward };
}

/** Practice on a chapter: the first game of the day is rewarded (like the old signs minigame). */
export function applyPractice(state: GameState, grade: Grade, now: Date): { state: GameState; reward: { xp: number; coins: number } | null } {
  const total = Object.values(grade.byChapter).reduce((n, t) => n + t.answered, 0);
  return applyMinigame(recordAnswers(state, grade.byChapter, now), Math.max(0, total - grade.errors), now);
}

export interface TopicStat extends ChapterTally {
  readonly chapter: string;
  readonly title: string;
  /** wrong / answered, 0..1 */
  readonly rate: number;
}

export interface StatsView {
  readonly summary: { readonly count: number; readonly passed: number; readonly avgErrors: number | null };
  /** errors of the last schede, oldest first */
  readonly trend: { readonly game: readonly number[]; readonly official: readonly number[] };
  /** chapters with enough answers in the window, worst first */
  readonly topics: readonly TopicStat[];
  /** the (up to) 3 worst chapters that do have errors */
  readonly review: readonly TopicStat[];
}

export function statsView(state: GameState, now: Date, chapters: readonly Chapter[]): StatsView {
  const exams = state.exams;
  const passed = exams.filter((e) => e.errors <= 3).length;
  const avg = exams.length ? Math.round((exams.reduce((n, e) => n + e.errors, 0) / exams.length) * 10) / 10 : null;

  const today = dayNumber(dayKey(now));
  const totals = new Map<string, [number, number]>();
  for (const [d, tallies] of Object.entries(state.quizDays)) {
    if (today - dayNumber(d) >= STATS_DAYS) continue;
    for (const [c, [a, w]] of Object.entries(tallies)) {
      const t = totals.get(c) ?? [0, 0];
      totals.set(c, [t[0] + a, t[1] + w]);
    }
  }
  const topics = chapters
    .map((c) => {
      const [answered, wrong] = totals.get(c.id) ?? [0, 0];
      return { chapter: c.id, title: c.title, answered, wrong, rate: answered ? wrong / answered : 0 };
    })
    .filter((t) => t.answered >= MIN_ANSWERS)
    .sort((x, y) => y.rate - x.rate || y.answered - x.answered);

  return {
    summary: { count: exams.length, passed, avgErrors: avg },
    trend: { game: exams.slice(-TREND).map((e) => e.errors), official: state.schede.slice(-TREND).map((e) => e.errors) },
    topics,
    review: topics.filter((t) => t.wrong > 0).slice(0, 3),
  };
}

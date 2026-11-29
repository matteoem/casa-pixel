import type { Question, QuizBank } from './quizBank';

/** The real exam: 30 true/false statements, 20 minutes, passed with at most 3 errors. */
export const EXAM = { questions: 30, minutes: 20, maxErrors: 3 } as const;
export const PRACTICE_SIZE = 10;

export function shuffle<T>(list: readonly T[], rng: () => number): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j] as T, a[i] as T];
  }
  return a;
}

/** `n` questions of one chapter, one per quesito (group). */
function pick(bank: QuizBank, chapter: string, n: number, rng: () => number): Question[] {
  const byGroup = new Map<string, Question[]>();
  for (const q of bank.questions) {
    if (q.chapter !== chapter) continue;
    const list = byGroup.get(q.group) ?? [];
    list.push(q);
    byGroup.set(q.group, list);
  }
  return shuffle([...byGroup.values()], rng)
    .slice(0, n)
    .map((variants) => variants[Math.floor(rng() * variants.length)] as Question);
}

/** A scheda like the real one: each chapter's quota, in the chapters' order, no repeated quesito. */
export function buildExam(bank: QuizBank, rng: () => number = Math.random): Question[] {
  return bank.chapters.flatMap((c) => pick(bank, c.id, c.quota, rng));
}

/** Practice on one chapter. */
export function buildPractice(bank: QuizBank, chapter: string, rng: () => number = Math.random, size = PRACTICE_SIZE): Question[] {
  return pick(bank, chapter, size, rng);
}

/**
 * A short mixed session (paying a Patentino Delivery order): `fromReview` questions from the
 * chapters she should review (if any), the rest from anywhere; never the same quesito twice.
 */
export function buildMixed(
  bank: QuizBank,
  reviewChapters: readonly string[],
  rng: () => number = Math.random,
  size = 5,
  fromReview = 3,
): Question[] {
  const out: Question[] = [];
  const groups = new Set<string>();
  const take = (pool: readonly Question[], n: number) => {
    for (const q of shuffle(pool, rng)) {
      if (n <= 0) break;
      if (groups.has(q.group)) continue;
      groups.add(q.group);
      out.push(q);
      n--;
    }
  };
  if (reviewChapters.length) take(bank.questions.filter((q) => reviewChapters.includes(q.chapter)), fromReview);
  take(bank.questions, size - out.length);
  return shuffle(out, rng);
}

export interface ChapterTally {
  readonly answered: number;
  readonly wrong: number;
}

export interface Grade {
  readonly errors: number;
  readonly passed: boolean;
  /** indices of the wrong (or unanswered) questions */
  readonly wrong: readonly number[];
  readonly byChapter: Readonly<Record<string, ChapterTally>>;
}

/** Corrects a set of answers; null (not answered, time up) counts as an error. */
export function gradeAnswers(questions: readonly Question[], answers: readonly (boolean | null)[]): Grade {
  const wrong: number[] = [];
  const byChapter: Record<string, ChapterTally> = {};
  questions.forEach((q, i) => {
    const ok = answers[i] === q.answer;
    if (!ok) wrong.push(i);
    const t = byChapter[q.chapter] ?? { answered: 0, wrong: 0 };
    byChapter[q.chapter] = { answered: t.answered + 1, wrong: t.wrong + (ok ? 0 : 1) };
  });
  return { errors: wrong.length, passed: wrong.length <= EXAM.maxErrors, wrong, byChapter };
}

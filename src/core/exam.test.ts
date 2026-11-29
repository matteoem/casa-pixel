import { describe, expect, it } from 'vitest';
import { buildExam, buildMixed, buildPractice, EXAM, gradeAnswers } from './exam';
import type { Question, QuizBank } from './quizBank';

/** Deterministic rng (mulberry32). */
function seeded(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 25 chapters like the real listato: 5 worth two questions, 20 worth one; 6 groups of 4 variants each. */
function fakeBank(): QuizBank {
  const chapters = Array.from({ length: 25 }, (_, i) => ({ id: `c${i}`, title: `Capitolo ${i}`, quota: i < 5 ? 2 : 1 }));
  const questions: Question[] = [];
  for (const c of chapters)
    for (let g = 0; g < 6; g++)
      for (let v = 0; v < 4; v++)
        questions.push({ id: `${c.id}-${g}-${v}`, text: 't', answer: v % 2 === 0, chapter: c.id, group: `${c.id}-${g}`, image: null });
  return { source: { listDate: '2025-04-23', page: '' }, chapters, questions };
}

describe('buildExam', () => {
  it('30 questions distributed like the real exam, in chapter order', () => {
    const bank = fakeBank();
    const exam = buildExam(bank, seeded(1));
    expect(exam).toHaveLength(EXAM.questions);
    for (const c of bank.chapters) expect(exam.filter((q) => q.chapter === c.id)).toHaveLength(c.quota);
    const order = exam.map((q) => bank.chapters.findIndex((c) => c.id === q.chapter));
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  it('never two variants of the same quesito', () => {
    for (let s = 0; s < 50; s++) {
      const exam = buildExam(fakeBank(), seeded(s));
      expect(new Set(exam.map((q) => q.group)).size).toBe(exam.length);
    }
  });

  it('same seed, same scheda; different seeds, different schede', () => {
    const ids = (s: number) => buildExam(fakeBank(), seeded(s)).map((q) => q.id);
    expect(ids(7)).toEqual(ids(7));
    expect(ids(7)).not.toEqual(ids(8));
  });
});

describe('buildPractice', () => {
  it('10 questions from one chapter, distinct quesiti while there are enough', () => {
    const p = buildPractice(fakeBank(), 'c3', seeded(2));
    expect(p).toHaveLength(6); // only 6 quesiti in the fake chapter
    expect(p.every((q) => q.chapter === 'c3')).toBe(true);
    expect(new Set(p.map((q) => q.group)).size).toBe(6);
    expect(buildPractice(fakeBank(), 'c3', seeded(2), 4)).toHaveLength(4);
  });
});

describe('gradeAnswers', () => {
  const q = (id: string, answer: boolean, chapter: string): Question => ({ id, text: '', answer, chapter, group: id, image: null });
  const questions = [q('1', true, 'a'), q('2', false, 'a'), q('3', true, 'b'), q('4', false, 'b')];

  it('counts errors, passes with at most 3, splits by chapter', () => {
    const r = gradeAnswers(questions, [true, true, true, false]);
    expect(r.errors).toBe(1);
    expect(r.wrong).toEqual([1]);
    expect(r.passed).toBe(true);
    expect(r.byChapter).toEqual({ a: { answered: 2, wrong: 1 }, b: { answered: 2, wrong: 0 } });
  });

  it('an unanswered question (time up) is an error', () => {
    const r = gradeAnswers(questions, [true, null, null, null]);
    expect(r.errors).toBe(3);
    expect(r.wrong).toEqual([1, 2, 3]);
  });

  it('more than 3 errors fails', () => {
    expect(gradeAnswers(questions, [false, true, false, true]).passed).toBe(false);
  });
});

describe('buildMixed (paying a delivery)', () => {
  it('3 questions from the chapters to review, 2 from anywhere, never the same quesito twice', () => {
    for (let seed = 0; seed < 30; seed++) {
      const q = buildMixed(fakeBank(), ['c3', 'c7'], seeded(seed));
      expect(q).toHaveLength(5);
      expect(q.filter((x) => x.chapter === 'c3' || x.chapter === 'c7').length).toBeGreaterThanOrEqual(3);
      expect(new Set(q.map((x) => x.group)).size).toBe(5);
    }
  });

  it('with nothing to review, 5 from anywhere', () => {
    const q = buildMixed(fakeBank(), [], seeded(4));
    expect(q).toHaveLength(5);
    expect(new Set(q.map((x) => x.chapter)).size).toBeGreaterThan(1);
  });
});

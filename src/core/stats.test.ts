import { describe, expect, it } from 'vitest';
import { schedaReward } from './economy';
import type { Grade } from './exam';
import { applyExam, applyPractice, examReward, recordAnswers, statsView, STATS_DAYS } from './stats';
import { newState, type GameState } from './state';

const at = (day: number, hour = 20) => new Date(2026, 10, day, hour, 0, 0);
const grade = (errors: number, byChapter: Grade['byChapter']): Grade => ({ errors, passed: errors <= 3, wrong: [], byChapter });
const chapters = [
  { id: 'a', title: 'Precedenza', quota: 1 },
  { id: 'b', title: 'Sorpasso', quota: 1 },
  { id: 'c', title: 'Segnali', quota: 1 },
  { id: 'd', title: 'Luci', quota: 1 },
];

describe('in-game scheda', () => {
  it('is rewarded once a day, and always less than the official one (that is the one that counts)', () => {
    const first = applyExam(newState(), grade(2, {}), at(10));
    expect(first.reward).toEqual(examReward(true));
    expect(applyExam(first.state, grade(0, {}), at(10)).reward).toBeNull();
    expect(applyExam(first.state, grade(0, {}), at(11)).reward).not.toBeNull();
    expect(examReward(true).xp).toBeLessThan(schedaReward(30, false).xp);
  });

  it('is saved apart from the official schede', () => {
    const s = applyExam(newState(), grade(5, {}), at(10)).state;
    expect(s.exams).toHaveLength(1);
    expect(s.exams[0]?.errors).toBe(5);
    expect(s.schede).toHaveLength(0);
  });
});

describe('practice', () => {
  it('is rewarded (less and less during the day) and feeds the stats', () => {
    const r = applyPractice(newState(), grade(2, { a: { answered: 10, wrong: 2 } }), at(10));
    expect(r.reward).not.toBeNull();
    let s = r.state;
    for (let i = 0; i < 2; i++) s = applyPractice(s, grade(0, {}), at(10)).state;
    expect(applyPractice(s, grade(0, {}), at(10)).reward).toBeNull();
    expect(statsView(r.state, at(10), chapters).topics[0]).toMatchObject({ chapter: 'a', answered: 10, wrong: 2 });
  });
});

describe('statsView', () => {
  function played(): GameState {
    let s = newState();
    s = applyExam(s, grade(6, { a: { answered: 6, wrong: 5 }, b: { answered: 6, wrong: 1 } }), at(10)).state;
    s = applyExam(s, grade(2, { a: { answered: 6, wrong: 2 }, b: { answered: 6, wrong: 0 }, c: { answered: 3, wrong: 3 } }), at(11)).state;
    return { ...s, schede: [{ day: '2026-11-11', errors: 4, at: '' }] };
  }

  it('summary and the two trends (in-game and official app)', () => {
    const v = statsView(played(), at(11), chapters);
    expect(v.summary).toEqual({ count: 2, passed: 1, avgErrors: 4 });
    expect(v.trend.game).toEqual([6, 2]);
    expect(v.trend.official).toEqual([4]);
  });

  it('chapters from the worst, only with at least 8 answers; top 3 with errors to review', () => {
    const v = statsView(played(), at(11), chapters);
    expect(v.topics.map((t) => t.chapter)).toEqual(['a', 'b']); // c has only 3 answers
    expect(v.topics[0]).toMatchObject({ title: 'Precedenza', answered: 12, wrong: 7 });
    expect(v.review.map((t) => t.chapter)).toEqual(['a', 'b']);
  });

  it('a chapter answered without errors is not something to review', () => {
    let s = applyPractice(newState(), grade(0, { d: { answered: 10, wrong: 0 } }), at(10)).state;
    s = applyPractice(s, grade(0, { a: { answered: 10, wrong: 1 } }), at(11)).state;
    expect(statsView(s, at(11), chapters).review.map((t) => t.chapter)).toEqual(['a']);
  });

  it(`only the last ${STATS_DAYS} days count, and older days are dropped from the save`, () => {
    let s = applyPractice(newState(), grade(9, { a: { answered: 10, wrong: 9 } }), new Date(2026, 9, 1, 20)).state;
    s = applyPractice(s, grade(0, { b: { answered: 10, wrong: 1 } }), at(11)).state;
    const v = statsView(s, at(11), chapters);
    expect(v.topics.map((t) => t.chapter)).toEqual(['b']);
    expect(Object.keys(s.quizDays)).toEqual(['2026-11-11']);
  });

  it('only the last 10 schede in the trend', () => {
    let s = newState();
    for (let d = 1; d <= 12; d++) s = applyExam(s, grade(d, {}), at(d)).state;
    expect(statsView(s, at(12), chapters).trend.game).toEqual([3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  });
});

describe('right answers per chapter, for ever (the encyclopedia trophy)', () => {
  it('grows with each answer and never goes down; the first time it starts from the last 30 days', () => {
    const t = new Date(2026, 11, 3, 18);
    const old: GameState = { ...newState(), quizDays: { '2026-12-01': { '8': [10, 2] }, '2026-12-02': { '8': [5, 0], '9': [3, 3] } } };
    const s = recordAnswers(old, { '8': { answered: 4, wrong: 1 } }, t);
    expect(s.chapterRight).toEqual({ '8': 16, '9': 0 });
    const later = recordAnswers({ ...s, quizDays: {} }, { '9': { answered: 2, wrong: 0 } }, t);
    expect(later.chapterRight).toEqual({ '8': 16, '9': 2 });
  });
});

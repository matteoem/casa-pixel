import { describe, expect, it } from 'vitest';
import { firstReadyPrizeDay, monthView, nextPrize } from './streakCalendar';
import { applyScheda, FULL_DAY_COINS, newState, QUIZ_GOAL, type GameState } from './state';
import { recordAnswers } from './stats';
import { STREAK_REWARDS } from './streak';

const at = (day: string) => new Date(`${day}T18:00:00`);
const days = (from: string, n: number): string[] =>
  Array.from({ length: n }, (_, i) => new Date(new Date(`${from}T12:00:00Z`).getTime() + i * 86400000).toISOString().slice(0, 10));
const withDays = (list: string[]): GameState => ({ ...newState(), streakDays: list });
const cell = (v: ReturnType<typeof monthView>, day: number) => v.cells.find((c) => c.day === day)!;

describe('the calendar of the month', () => {
  it('has every day of the month, starting on the right weekday (Monday first)', () => {
    const v = monthView(newState(), 2026, 11, at('2026-12-10'));
    expect(v.cells).toHaveLength(31);
    expect(v.offset).toBe(1); // 1 December 2026 is a Tuesday
  });

  it('marks done days, a day saved by the joker, missed days, today and the future', () => {
    // 7 days done (a joker earned), the 8th missed, the 9th done; today is the 11th, the 10th missed
    const s = withDays([...days('2026-12-01', 7), '2026-12-09']);
    const v = monthView(s, 2026, 11, at('2026-12-11'));
    expect(cell(v, 1).mark).toBe('done');
    expect(cell(v, 8).mark).toBe('joker');
    expect(cell(v, 9).mark).toBe('done');
    expect(cell(v, 10).mark).toBe('missed');
    expect(cell(v, 11).mark).toBe('today');
    expect(cell(v, 12).mark).toBe('future');
  });

  it('before she started there is nothing to mark', () => {
    const v = monthView(withDays(['2026-12-05']), 2026, 11, at('2026-12-06'));
    expect(cell(v, 3).mark).toBe('none');
  });
});

describe('the gifts on the calendar', () => {
  it('the next streak prizes sit on the days she would reach them; only the next one is shown', () => {
    // 3 days done up to yesterday, today not yet: today would be day 4, the 5-day prize is tomorrow
    const s = { ...withDays(days('2026-12-01', 3)), streakRewards: [2] };
    const v = monthView(s, 2026, 11, at('2026-12-04'));
    const five = cell(v, 5).gift;
    expect(five).toMatchObject({ kind: 'streak', days: 5, revealed: true, claimed: false });
    // the next milestones are 10 and 21 days (no prize at 7 and 14 any more: in December the
    // advent box is there)
    expect(cell(v, 10).gift).toMatchObject({ kind: 'streak', days: 10, revealed: false });
    expect(cell(v, 21).gift).toMatchObject({ kind: 'streak', days: 21, revealed: false });
    expect(cell(v, 7).gift).toMatchObject({ kind: 'advent', n: 7 });
  });

  it('done today counts: the prize dates move one day earlier', () => {
    const s = { ...withDays(days('2026-12-01', 4)), streakRewards: [2] };
    expect(cell(monthView(s, 2026, 11, at('2026-12-04')), 5).gift).toMatchObject({ days: 5 });
  });

  it('the prizes already won stay on the day she won them: collected, or waiting to be collected', () => {
    const s = { ...withDays(days('2026-12-01', 5)), streakRewards: [2] };
    const v = monthView(s, 2026, 11, at('2026-12-06'));
    expect(cell(v, 2).gift).toMatchObject({ kind: 'streak', days: 2, claimed: true, ready: false });
    expect(cell(v, 5).gift).toMatchObject({ kind: 'streak', days: 5, claimed: false, ready: true, revealed: true });
    // the one after is still the next to reach, shown
    expect(cell(v, 10).gift).toMatchObject({ kind: 'streak', days: 10, ready: false, revealed: true });
  });

  it('the 30 days are the big one', () => {
    const v = monthView(withDays(['2026-12-01']), 2026, 11, at('2026-12-01'));
    const big = v.cells.find((c) => c.gift?.kind === 'streak' && c.gift.days === 30)?.gift;
    expect(big).toMatchObject({ big: true });
    expect(STREAK_REWARDS.at(-1)?.days).toBe(30);
  });

  it('December 1 to 24: the advent boxes, open once opened', () => {
    const s = { ...newState(), advent: ['2026-12-02'] };
    const v = monthView(s, 2026, 11, at('2026-12-03'));
    expect(cell(v, 2).gift).toMatchObject({ kind: 'advent', n: 2, opened: true });
    expect(cell(v, 24).gift).toMatchObject({ kind: 'advent', n: 24, opened: false });
    expect(cell(v, 25).gift).toBeNull();
  });
});

describe('moving between months', () => {
  it('back to the month she started, forward to the month of the last prize to come', () => {
    const s = withDays(days('2026-11-28', 3));
    const v = monthView(s, 2026, 11, at('2026-12-01'));
    expect(v.canPrev).toBe(true);
    expect(monthView(s, 2026, 10, at('2026-12-01')).canPrev).toBe(false);
    // 3 days done, today not yet: the 30 days would be on 27 December
    expect(monthView(s, 2026, 10, at('2026-12-01')).canNext).toBe(true);
    expect(v.canNext).toBe(false);
    expect(v.cells.find((c) => c.day === 27)?.gift).toMatchObject({ kind: 'streak', days: 30 });
  });
});

describe('a full day is a small party', () => {
  it('the day the quizzes and the scheda are both done brings a few coins, once', () => {
    const t = at('2026-12-03');
    const s0 = recordAnswers(newState(), { '1': { answered: QUIZ_GOAL, wrong: 0 } }, t);
    const r1 = applyScheda(s0, 2, t);
    expect(r1.state.coins - s0.coins).toBe(r1.reward.coins + FULL_DAY_COINS);
    // a second scheda the same day: no second party
    const r2 = applyScheda(r1.state, 2, t);
    expect(r2.state.streakDays).toEqual(['2026-12-03']);
    expect(r2.state.coins - r1.state.coins).toBe(r2.reward.coins);
    // the quizzes after the scheda complete it too
    const r3 = recordAnswers(applyScheda(newState(), 2, t).state, { '1': { answered: QUIZ_GOAL, wrong: 0 } }, t);
    expect(r3.coins - applyScheda(newState(), 2, t).state.coins).toBe(FULL_DAY_COINS);
  });
});

describe('the next prize (on the card of the day)', () => {
  it('how many days to the next prize, and which', () => {
    const s = { ...withDays(days('2026-12-01', 3)), streakRewards: [2] };
    expect(nextPrize(s, at('2026-12-04'))).toMatchObject({ days: 5, inDays: 1, big: false });
    expect(nextPrize(s, at('2026-12-03'))).toMatchObject({ days: 5, inDays: 2 });
  });

  it('none once the 30 days are reached', () => {
    expect(nextPrize(withDays(days('2026-11-01', 30)), at('2026-11-30'))).toBeNull();
  });
});

describe('where the calendar opens', () => {
  it('on the day of the first prize waiting to be collected, if any', () => {
    const s = { ...withDays(days('2026-11-20', 12)), streakRewards: [2] };
    expect(firstReadyPrizeDay(s, at('2026-12-01'))).toBe('2026-11-24');
    expect(firstReadyPrizeDay({ ...s, streakRewards: [2, 5, 7, 10] }, at('2026-12-01'))).toBeNull();
  });
});

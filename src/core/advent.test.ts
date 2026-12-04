import { describe, expect, it } from 'vitest';
import { hasSprite } from '../art/sprites';
import { ADVENT, adventToday, adventView, openAdvent } from './advent';
import { booksView } from './books';
import { ROOMS } from '../world/rooms';
import { homeOf } from './home';
import { newState, QUIZ_GOAL, type GameState } from './state';
import { dayKey } from './time';

const dec = (d: number, h = 18) => new Date(2026, 11, d, h);
/** a state where `n` quizzes were answered on that real day */
const quizzed = (s: GameState, at: Date, n: number): GameState => ({ ...s, quizDays: { ...s.quizDays, [dayKey(at)]: { segnali: [n, 0] } } });

describe('advent calendar', () => {
  it('the 24th: the Christmas book, whole (four recipes open, its prize in the backpack)', () => {
    const t = dec(24);
    const r = openAdvent(quizzed(newState(), t, QUIZ_GOAL), t);
    if (!r) throw new Error('should open');
    expect(r.state.bonusRecipes).toEqual(expect.arrayContaining(['tacchino', 'lasagne', 'struffoli', 'cotechino']));
    expect(booksView(r.state).find((b) => b.id === 'natale')?.complete).toBe(true);
    expect(r.state.advent).toContain(dayKey(t));
  });

  it('24 boxes, one per day, the 24th the Christmas recipe book, the others with their picture', () => {
    expect(ADVENT).toHaveLength(24);
    expect(ADVENT[23]?.sprite).toBeNull();
    expect(ADVENT[23]?.book).toBe('natale');
    for (const a of ADVENT.slice(0, 23)) expect(a.sprite && hasSprite('furniture', a.sprite.slice(4)), String(a.sprite)).toBe(true);
  });

  it('only from the 1st to the 24th of December', () => {
    expect(adventToday(newState(), new Date(2026, 10, 30, 18)).day).toBeNull();
    expect(adventToday(newState(), dec(1)).day).toBe(1);
    expect(adventToday(newState(), dec(24)).day).toBe(24);
    expect(adventToday(newState(), dec(25)).day).toBeNull();
  });

  it("today's box opens once the quizzes of today are done", () => {
    const t = dec(3);
    expect(adventToday(quizzed(newState(), t, 9), t).status).toBe('locked');
    expect(adventToday(quizzed(newState(), t, QUIZ_GOAL), t).status).toBe('ready');
    expect(openAdvent(quizzed(newState(), t, 9), t)).toBeNull();
  });

  it('opening it: the decoration comes as a parcel, and the box stays open', () => {
    const t = dec(3);
    const r = openAdvent(quizzed(newState(), t, QUIZ_GOAL + 2), t);
    if (!r) throw new Error('should open');
    expect(r.item.sprite).toBe(ADVENT[2]?.sprite);
    expect(r.state.parcels).toEqual([]);
    expect(homeOf(r.state.home, ROOMS).backpack.map((p) => p.sprite)).toEqual([ADVENT[2]?.sprite]);
    expect(adventToday(r.state, t).status).toBe('opened');
    expect(openAdvent(r.state, t)).toBeNull();
  });

  it('a missed day stays closed; the calendar shows what she found', () => {
    let s = quizzed(newState(), dec(1), QUIZ_GOAL);
    s = (openAdvent(s, dec(1)) as { state: GameState }).state;
    const view = adventView(s, dec(3));
    expect(view[0]).toBe('opened');
    expect(view[1]).toBe('missed');
    expect(view[2]).toBe('today');
    expect(view[3]).toBe('future');
  });
});

describe('advent calendar after the season', () => {
  it('until 6 January it still shows what she found, and the boxes left closed are missed', () => {
    let s = quizzed(newState(), dec(1), QUIZ_GOAL);
    s = (openAdvent(s, dec(1)) as { state: GameState }).state;
    const view = adventView(s, new Date(2027, 0, 3, 18));
    expect(view[0]).toBe('opened');
    expect(view[1]).toBe('missed');
    expect(view[23]).toBe('missed');
  });

  it('the night of 30 November (before 4:00 it is still the 30th) nothing is missed yet', () => {
    const view = adventView(newState(), new Date(2026, 11, 1, 2));
    expect(view.every((v) => v === 'future')).toBe(true);
  });
});

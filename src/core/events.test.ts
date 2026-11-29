import { describe, expect, it } from 'vitest';
import { EVENT_REWARD, eventDue, eventForDay, markEvent } from './events';
import { applyScheda, newState } from './state';

const day = (d: number, h = 19) => new Date(2026, 11, d, h);

describe('rare events', () => {
  it('some days have an event and some do not; the same day always gives the same answer', () => {
    const days = Array.from({ length: 30 }, (_, i) => `2026-12-${String(i + 1).padStart(2, '0')}`);
    const results = days.map((d) => eventForDay(d, false));
    expect(results.filter(Boolean).length).toBeGreaterThan(3);
    expect(results.filter((r) => r === null).length).toBeGreaterThan(3);
    expect(days.map((d) => eventForDay(d, false))).toEqual(results);
  });

  it('the work aperitif never happens at the weekend', () => {
    for (let i = 1; i <= 60; i++) expect(eventForDay(`2027-01-${String((i % 28) + 1).padStart(2, '0')}`, true)).not.toBe('aperitivo');
  });

  it('never before the scheda of the day (no excuses)', () => {
    const d = findEventDay();
    expect(eventDue(newState(), d)).toBeNull();
    const done = applyScheda(newState(), 4, d).state;
    expect(eventDue(done, d)).not.toBeNull();
  });

  it('at most once a day', () => {
    const d = findEventDay();
    const done = applyScheda(newState(), 4, d).state;
    const ev = eventDue(done, d);
    if (!ev) throw new Error('expected an event');
    const after = markEvent(done, ev, d);
    expect(after.xp).toBe(done.xp + EVENT_REWARD[ev].xp);
    expect(eventDue(after, d)).toBeNull();
  });
});

/** first December evening that has an event */
function findEventDay(): Date {
  for (let d = 1; d <= 31; d++) {
    const date = day(d);
    const done = applyScheda(newState(), 4, date).state;
    if (eventDue(done, date)) return date;
  }
  throw new Error('no event day in December');
}

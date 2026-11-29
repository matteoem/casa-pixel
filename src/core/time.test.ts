import { describe, expect, it } from 'vitest';
import { dayKey, dayNumber, isWeekend, partOfDay } from './time';

const at = (y: number, mo: number, d: number, h: number, mi = 0) => new Date(y, mo - 1, d, h, mi);

describe('game day', () => {
  it('the day changes at 4:00, not at midnight', () => {
    expect(dayKey(at(2026, 12, 1, 23, 30))).toBe('2026-12-01');
    expect(dayKey(at(2026, 12, 2, 1, 0))).toBe('2026-12-01');
    expect(dayKey(at(2026, 12, 2, 3, 59))).toBe('2026-12-01');
    expect(dayKey(at(2026, 12, 2, 4, 0))).toBe('2026-12-02');
  });

  it('weekend follows the game day (Saturday night at 2:00 is still Saturday)', () => {
    expect(isWeekend(at(2026, 12, 5, 12))).toBe(true); // Saturday
    expect(isWeekend(at(2026, 12, 7, 2))).toBe(true); // Monday 2:00 -> still Sunday
    expect(isWeekend(at(2026, 12, 7, 9))).toBe(false); // Monday
  });

  it('parts of the day: morning, afternoon, evening from 18:00', () => {
    expect(partOfDay(at(2026, 12, 1, 7))).toBe('mattina');
    expect(partOfDay(at(2026, 12, 1, 13))).toBe('pomeriggio');
    expect(partOfDay(at(2026, 12, 1, 17, 59))).toBe('pomeriggio');
    expect(partOfDay(at(2026, 12, 1, 18))).toBe('sera');
    expect(partOfDay(at(2026, 12, 2, 1))).toBe('sera');
  });

  it('day numbers are consecutive integers across months', () => {
    expect(dayNumber('2026-12-01') - dayNumber('2026-11-30')).toBe(1);
    expect(dayNumber('2027-01-01') - dayNumber('2026-12-31')).toBe(1);
  });
});

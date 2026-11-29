import { describe, expect, it } from 'vitest';
import { cleanDirt, DIRT_PER_DAY, dirtForDay, pendingDirt, type DirtSpot } from './dirt';
import { newState, questStatus, todaysQuests } from './state';

const spots: DirtSpot[] = Array.from({ length: 10 }, (_, i) => ({ id: `s${i}`, room: i < 5 ? 'salone' : 'cucina', x: i, y: 5, kind: i % 3 ? 'stain' : 'bag' }));

/** First evening (from 2026-11-01) whose quests include "pulire", and one without it. */
function days(): { cleaning: Date; later: Date; other: Date } {
  const cleaningDays: Date[] = [];
  let other: Date | null = null;
  for (let d = 1; d < 60; d++) {
    const t = new Date(2026, 10, d, 20);
    if (todaysQuests(t).some((q) => q.id === 'pulire')) cleaningDays.push(t);
    else other ??= t;
  }
  const [cleaning, later] = cleaningDays;
  if (!cleaning || !later || !other) throw new Error('not enough cleaning days in two months');
  return { cleaning, later, other };
}

describe('dirt around the house', () => {
  it('the same spots all day long, different on another day', () => {
    const a = dirtForDay('2026-11-10', spots).map((s) => s.id);
    expect(a).toHaveLength(DIRT_PER_DAY);
    expect(new Set(a).size).toBe(DIRT_PER_DAY);
    expect(dirtForDay('2026-11-10', spots).map((s) => s.id)).toEqual(a);
    const week = new Set(Array.from({ length: 7 }, (_, d) => dirtForDay(`2026-11-1${d}`, spots).map((s) => s.id).join()));
    expect(week.size).toBeGreaterThan(1);
  });

  it('shows up only on days when cleaning is one of the quests', () => {
    const { cleaning, other } = days();
    expect(pendingDirt(newState(), cleaning, spots)).toHaveLength(DIRT_PER_DAY);
    expect(pendingDirt(newState(), other, spots)).toEqual([]);
  });

  it('each spot cleaned disappears; the last one completes the "pulire" quest', () => {
    const { cleaning } = days();
    let state = newState();
    const todo = pendingDirt(state, cleaning, spots);
    for (const [i, spot] of todo.entries()) {
      const r = cleanDirt(state, spot.id, cleaning, spots);
      state = r.state;
      expect(r.left).toBe(todo.length - i - 1);
      expect(r.finished).toBe(i === todo.length - 1);
    }
    expect(pendingDirt(state, cleaning, spots)).toEqual([]);
    expect(questStatus(state, cleaning).find((q) => q.id === 'pulire')?.done).toBe(true);
  });

  it('cleaning twice, or a spot that is not dirty today, changes nothing', () => {
    const { cleaning } = days();
    const first = pendingDirt(newState(), cleaning, spots)[0] as DirtSpot;
    const once = cleanDirt(newState(), first.id, cleaning, spots).state;
    expect(cleanDirt(once, first.id, cleaning, spots).state).toBe(once);
    const notToday = spots.find((s) => !pendingDirt(newState(), cleaning, spots).some((p) => p.id === s.id)) as DirtSpot;
    expect(cleanDirt(once, notToday.id, cleaning, spots).state).toBe(once);
  });

  it('what was cleaned on another day does not count', () => {
    const { cleaning, later } = days();
    let s = newState();
    for (const spot of pendingDirt(s, cleaning, spots)) s = cleanDirt(s, spot.id, cleaning, spots).state;
    expect(pendingDirt(s, later, spots)).toHaveLength(DIRT_PER_DAY);
  });
});

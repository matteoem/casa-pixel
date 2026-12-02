import { describe, expect, it } from 'vitest';
import { CLEAN_ENOUGH, dustOf, DUSTY_ROOMS, dustyRooms, houseProgress, vacuum } from './vacuum';
import { newState, type GameState } from './state';
import { questStatus } from './quests';
import { gameNowOf } from './calendar';
import { missedDays, wakeAfterAbsence } from './daily';
import { dayKey } from './time';

const day = '2026-12-02'; // a Wednesday
const now = new Date(`${day}T10:00:00`);
const saturday = new Date('2026-12-05T10:00:00');
/** every room 4x5 = 20 floor tiles */
const tiles = (_room: string) => Array.from({ length: 20 }, (_, i) => `${1 + (i % 4)},${3 + Math.floor(i / 4)}`);

describe('which rooms are dusty', () => {
  it('2 rooms on weekdays, 3 at the weekend, always the same for that day', () => {
    expect(dustyRooms(day, false, 0)).toHaveLength(2);
    expect(dustyRooms('2026-12-05', true, 0)).toHaveLength(3);
    expect(dustyRooms(day, false, 0)).toEqual(dustyRooms(day, false, 0));
    for (const r of dustyRooms(day, false, 0)) expect(DUSTY_ROOMS).toContain(r);
  });
  it('one more room for every day she stayed away, at most the whole house', () => {
    expect(dustyRooms(day, false, 2)).toHaveLength(4);
    expect(dustyRooms(day, false, 9)).toHaveLength(DUSTY_ROOMS.length);
  });
});

describe('the dust on the floor', () => {
  it('cleaning is a quest every day', () => {
    expect(questStatus(newState(), now).map((q) => q.id)).toContain('pulire');
    expect(questStatus(newState(), saturday).map((q) => q.id)).toContain('pulire');
  });
  it('all the floor of the dusty rooms, nothing elsewhere; nothing once the house is clean', () => {
    const s = newState();
    const rooms = dustyRooms(day, false, 0);
    const dust = dustOf(s, now, 0, tiles);
    expect(Object.keys(dust).sort()).toEqual([...rooms].sort());
    for (const r of rooms) expect(dust[r]).toHaveLength(20);
  });
});

describe('vacuuming', () => {
  const sweep = (s: GameState, room: string, n: number) => vacuum(s, now, 0, room, tiles(room).slice(0, n), tiles);

  it('the tiles she passes over are clean; a room counts from 85%', () => {
    const [room] = dustyRooms(day, false, 0) as [string];
    const need = Math.ceil(20 * CLEAN_ENOUGH);
    const r1 = sweep(newState(), room, need - 1);
    expect(r1.roomDone).toBe(false);
    expect(dustOf(r1.state, now, 0, tiles)[room]).toHaveLength(20 - (need - 1));
    const r2 = sweep(r1.state, room, need);
    expect(r2.roomDone).toBe(true);
    // a room done is all clean: the last specks go away by themselves
    expect(dustOf(r2.state, now, 0, tiles)[room]).toBeUndefined();
  });

  it('the bar fills for the whole house; the last room completes the quest once', () => {
    let s = newState();
    const rooms = dustyRooms(day, false, 0);
    expect(houseProgress(s, now, 0, tiles)).toBe(0);
    let finished = 0;
    for (const room of rooms) {
      const r = sweep(s, room, 20);
      s = r.state;
      if (r.finished) finished++;
    }
    expect(finished).toBe(1);
    expect(houseProgress(s, now, 0, tiles)).toBe(1);
    expect(questStatus(s, now).find((q) => q.id === 'pulire')?.done).toBe(true);
    expect(dustOf(s, now, 0, tiles)).toEqual({});
    // vacuuming again does not pay twice
    const xp = s.xp;
    expect(sweep(s, rooms[0]!, 20).state.xp).toBe(xp);
  });

  it('a room that is not dusty today is not touched', () => {
    const clean = DUSTY_ROOMS.find((r) => !dustyRooms(day, false, 0).includes(r))!;
    const r = sweep(newState(), clean, 20);
    expect(r.state).toEqual(newState());
  });

  it('the rooms are fixed once she starts: a day missed counted later does not add one', () => {
    const [room] = dustyRooms(day, false, 0) as [string];
    const s = sweep(newState(), room, 3).state;
    expect(Object.keys(dustOf(s, now, 3, tiles)).sort()).toEqual([...dustyRooms(day, false, 0)].sort());
  });

  it('something lost under the dust: found once, with its little reward', () => {
    const rooms = dustyRooms(day, false, 0);
    let s = newState();
    const found: string[] = [];
    for (const room of rooms) {
      const r = sweep(s, room, 20);
      s = r.state;
      found.push(...r.found.map((f) => f.kind));
    }
    expect(found.length).toBeGreaterThanOrEqual(1);
    expect(found.length).toBeLessThanOrEqual(2);
    expect(s.coins).toBeGreaterThan(newState().coins);
  });
});

describe('away for days after cleaning (the game day does not move while she is away)', () => {
  const real = new Date('2026-11-30T18:00:00');
  const s0 = newState();
  const gameDay = dayKey(gameNowOf(s0.calendar));
  const before: GameState = { ...s0, streakDays: ['2026-11-27'], chores: { [gameDay]: ['pulire', 'letto'] } };

  it('coming back after missed days, a new game day starts: the dust is back, the chores are new', () => {
    const s = wakeAfterAbsence(before, real);
    expect(s.calendar).toMatchObject({ day: 2, phase: 'mattina' });
    const missed = missedDays(s, real);
    expect(missed).toBe(2);
    expect(Object.keys(dustOf(s, gameNowOf(s.calendar), missed, tiles)).length).toBeGreaterThan(2);
    expect(questStatus(s, gameNowOf(s.calendar), real).filter((q) => q.id !== 'scheda' && q.id !== 'quiz').every((q) => !q.done)).toBe(true);
  });

  it('once per absence: coming in again the same day changes nothing', () => {
    const s = wakeAfterAbsence(before, real);
    expect(wakeAfterAbsence(s, new Date('2026-11-30T21:00:00'))).toBe(s);
  });

  it('no absence (she played yesterday): the game day stays', () => {
    const s = { ...before, streakDays: ['2026-11-29'] };
    expect(wakeAfterAbsence(s, real)).toBe(s);
  });
});

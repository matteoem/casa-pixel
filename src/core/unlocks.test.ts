import { describe, expect, it } from 'vitest';
import { newState, type GameState } from './state';
import { checkUnlocks, isUnlocked, UNLOCKS } from './unlocks';

describe('progressive unlocks', () => {
  it('a new game starts with only the basics', () => {
    const s = newState();
    for (const u of UNLOCKS) expect(isUnlocked(s, u.id), u.id).toBe(false);
  });

  it('the first dish opens the recipe book and Patentino Delivery', () => {
    const s: GameState = { ...newState(), cookBook: { 'peanut-noodles': { best: 2, times: 1 } } };
    const r = checkUnlocks(s);
    expect(r.newly).toEqual(expect.arrayContaining(['ricettario', 'delivery']));
    expect(isUnlocked(r.state, 'delivery')).toBe(true);
    expect(isUnlocked(r.state, 'allenamento')).toBe(false);
  });

  it('practice and stats after the first delivery, the in-game scheda after a few', () => {
    const one = checkUnlocks({ ...newState(), deliveriesTotal: 1 });
    expect(one.newly).toEqual(expect.arrayContaining(['allenamento', 'statistiche']));
    expect(isUnlocked(one.state, 'scheda-gioco')).toBe(false);
    expect(isUnlocked(checkUnlocks({ ...newState(), deliveriesTotal: 3 }).state, 'scheda-gioco')).toBe(true);
  });

  it('the shop once she can afford something (or owns something)', () => {
    expect(isUnlocked(checkUnlocks({ ...newState(), coins: 29 }).state, 'negozio')).toBe(false);
    expect(isUnlocked(checkUnlocks({ ...newState(), coins: 30 }).state, 'negozio')).toBe(true);
  });

  it('once unlocked it stays, and it is announced only once', () => {
    const first = checkUnlocks({ ...newState(), coins: 40 });
    const spent = { ...first.state, coins: 0 };
    const again = checkUnlocks(spent);
    expect(isUnlocked(again.state, 'negozio')).toBe(true);
    expect(again.newly).toEqual([]);
    expect(again.state).toBe(spent);
  });
});

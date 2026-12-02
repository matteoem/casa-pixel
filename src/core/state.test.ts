import { describe, expect, it } from 'vitest';
import { applyScheda, markTipSeen, newState } from './state';

const evening = new Date(2026, 11, 1, 19, 0);
const later = new Date(2026, 11, 1, 21, 0);

describe('registering a scheda', () => {
  it('adds XP and coins, and the first one of the day gets the bonus', () => {
    const s0 = newState();
    const r1 = applyScheda(s0, 5, evening);
    const r2 = applyScheda(r1.state, 5, later);
    expect(r1.reward.xp).toBeGreaterThan(r2.reward.xp);
    expect(r2.state.xp).toBe(r1.reward.xp + r2.reward.xp);
    expect(r2.state.schede).toHaveLength(2);
  });

  it('reports the level up', () => {
    const r = applyScheda(applyScheda(newState(), 2, evening).state, 2, later);
    expect(r.levelUp).toBe(2);
  });

  it('does not mutate the previous state', () => {
    const s0 = newState();
    applyScheda(s0, 5, evening);
    expect(s0.xp).toBe(0);
  });

  it('rejects impossible error counts', () => {
    expect(() => applyScheda(newState(), -1, evening)).toThrow();
    expect(() => applyScheda(newState(), 31, evening)).toThrow();
  });
});

// the daily quests: quests.test.ts

describe('first-time tips', () => {
  it('a tip is new only the first time, and stays seen', () => {
    const a = markTipSeen(newState(), 'cucina');
    expect(a.first).toBe(true);
    const b = markTipSeen(a.state, 'cucina');
    expect(b.first).toBe(false);
    expect(b.state).toBe(a.state);
    expect(markTipSeen(b.state, 'scheda-gioco').first).toBe(true);
  });
});

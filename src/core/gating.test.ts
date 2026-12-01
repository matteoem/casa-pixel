import { describe, expect, it } from 'vitest';
import { buyFurniture, buyTint } from './catalog';
import { meets, requirementFor } from './gating';
import { buy } from './shop';
import { newState } from './state';

const rich = { ...newState(), coins: 10_000 };
const pro = { ...rich, xp: 5000, quizTotal: 1000 };

describe('what the shop asks before selling', () => {
  it('furniture and tints: free up to 20 coins, then level and in-game quizzes by price (all open in about two weeks)', () => {
    expect(requirementFor('mobili', 15)).toBeNull();
    expect(requirementFor('mobili', 40)).toEqual({ level: 3, quizzes: 40 });
    expect(requirementFor('mobili', 50)).toEqual({ level: 5, quizzes: 90 });
    expect(requirementFor('mobili', 80)).toEqual({ level: 6, quizzes: 120 });
    expect(requirementFor('mobili', 150)).toEqual({ level: 7, quizzes: 140 });
  });
  it('posters and music are the goal: one step harder', () => {
    expect(requirementFor('poster', 30)).toEqual({ level: 5, quizzes: 90 });
    expect(requirementFor('poster', 50)).toEqual({ level: 6, quizzes: 120 });
    expect(requirementFor('poster', 80)).toEqual({ level: 7, quizzes: 140 });
    expect(requirementFor('poster', 0)).toBeNull();
  });
  it('both the level and the quizzes are needed', () => {
    const req = { level: 2, quizzes: 30 };
    expect(meets({ ...newState(), xp: 100, quizTotal: 29 }, req)).toBe(false);
    expect(meets({ ...newState(), xp: 99, quizTotal: 30 }, req)).toBe(false);
    expect(meets({ ...newState(), xp: 100, quizTotal: 30 }, req)).toBe(true);
  });
});

describe('locked things cannot be bought', () => {
  it('posters and music', () => {
    expect(buy(rich, { id: 'gatto', price: 40 })).toEqual({ ok: false, reason: 'bloccato' });
    expect(buy(pro, { id: 'gatto', price: 40 }).ok).toBe(true);
  });
  it('furniture and tints', () => {
    expect(buyFurniture(rich, 'libreria')).toEqual({ ok: false, reason: 'bloccato' });
    expect(buyFurniture(pro, 'libreria').ok).toBe(true);
    expect(buyTint(rich, 'gen:sofa', 'blu')).toEqual({ ok: false, reason: 'bloccato' });
  });
});

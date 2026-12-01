import { levelForXp } from './economy';
import type { GameState } from './state';

/**
 * The shop is not all open from the start: the nicer things ask for a level and a number of
 * quizzes done in the game (any mode), so there is a reason to do one more. Posters and music,
 * the most personal things, are the goal: one step harder than furniture and tints.
 * Gifts are never locked.
 */
export interface Requirement {
  readonly level: number;
  readonly quizzes: number;
}

export type GateKind = 'mobili' | 'poster';

// tuned on an ordinary day (a scheda, the chores, two meals, some practice: about 150 XP and
// 10-20 quizzes): the whole shop opens in about two weeks; a long evening gets there sooner
const T2: Requirement = { level: 3, quizzes: 40 };
const T3: Requirement = { level: 5, quizzes: 90 };
const T4: Requirement = { level: 6, quizzes: 120 };
const T5: Requirement = { level: 7, quizzes: 140 };
export const TIERS: readonly Requirement[] = [T2, T3, T4, T5];

/** What a thing of this kind and price asks for (null: nothing). Music goes with the posters. */
export function requirementFor(kind: GateKind, price: number): Requirement | null {
  if (price <= 20) return null;
  if (kind === 'mobili') return price <= 40 ? T2 : price <= 60 ? T3 : price <= 90 ? T4 : T5;
  return price <= 40 ? T3 : price <= 60 ? T4 : T5;
}

export function meets(state: GameState, req: Requirement | null): boolean {
  return !req || (levelForXp(state.xp) >= req.level && (state.quizTotal ?? 0) >= req.quizzes);
}

/** "Livello 3 · 42/100 quiz": what is still missing, for the shop. */
export function requirementText(state: GameState, req: Requirement): string {
  const lv = levelForXp(state.xp);
  const parts = [lv >= req.level ? `Livello ${req.level} ✓` : `Livello ${req.level}`, `${Math.min(state.quizTotal ?? 0, req.quizzes)}/${req.quizzes} quiz`];
  return `🔒 ${parts.join(' · ')}`;
}

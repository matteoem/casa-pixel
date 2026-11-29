import { applyChore, questStatus, type GameState } from './state';
import { dayKey, dayNumber } from './time';

/**
 * On days when "pulire" is one of the quests the house is a bit dirty: stains on the floor and
 * rubbish bags here and there. Cleaning them all completes the quest.
 */
export interface DirtSpot {
  readonly id: string;
  readonly room: string;
  readonly x: number;
  readonly y: number;
  readonly kind: 'stain' | 'bag';
}

export const DIRT_PER_DAY = 4;

function hash(n: number): number {
  let h = Math.imul(n ^ 0x2545f491, 0x9e3779b1);
  h ^= h >>> 15;
  h = Math.imul(h, 0x85ebca77);
  return (h ^ (h >>> 13)) >>> 0;
}

/** The spots dirty on a given day: always the same ones for that day. */
export function dirtForDay(day: string, spots: readonly DirtSpot[], n = DIRT_PER_DAY): DirtSpot[] {
  const pool = [...spots];
  const out: DirtSpot[] = [];
  const base = dayNumber(day) * 131;
  for (let i = 0; i < n && pool.length; i++) {
    const [s] = pool.splice(hash(base + i) % pool.length, 1);
    if (s) out.push(s);
  }
  return out;
}

/** What is still dirty now: nothing unless cleaning is today's quest and not done yet. */
export function pendingDirt(state: GameState, now: Date, spots: readonly DirtSpot[]): DirtSpot[] {
  const quest = questStatus(state, now).find((q) => q.id === 'pulire');
  if (!quest || quest.done) return [];
  const day = dayKey(now);
  const cleaned = state.dirtCleaned?.day === day ? state.dirtCleaned.ids : [];
  return dirtForDay(day, spots).filter((s) => !cleaned.includes(s.id));
}

export interface CleanResult {
  readonly state: GameState;
  /** spots still dirty after this one */
  readonly left: number;
  /** this was the last one: the "pulire" quest is done (and rewarded) */
  readonly finished: boolean;
}

export function cleanDirt(state: GameState, spotId: string, now: Date, spots: readonly DirtSpot[]): CleanResult {
  const todo = pendingDirt(state, now, spots);
  if (!todo.some((s) => s.id === spotId)) return { state, left: todo.length, finished: false };
  const day = dayKey(now);
  const ids = state.dirtCleaned?.day === day ? state.dirtCleaned.ids : [];
  let next: GameState = { ...state, dirtCleaned: { day, ids: [...ids, spotId] } };
  const left = todo.length - 1;
  if (left === 0) next = applyChore(next, 'pulire', now).state;
  return { state: next, left, finished: left === 0 };
}

import type { Phase } from './calendar';
import { applyChore, quizzesOn, QUIZ_GOAL, type GameState } from './state';
import { dayKey, dayNumber, isWeekend } from './time';

/**
 * The quests of a game day. The scheda and the 10 quizzes (the study) and the cleaning are for
 * the whole day; the other chores belong to the morning or to the afternoon, so the day has a
 * rhythm: after lunch new ones appear (the afternoon ones wait until then, the morning ones left
 * can still be done). At most one "game" quest a day (fishing, shopping, the road signs, a good
 * dish), and only once that part of the game is open. Fixed for the whole game day.
 */
export type QuestPhase = Exclude<Phase, 'sera'>;

export interface Quest {
  readonly id: string;
  readonly title: string;
  /** where in the house it is done (shown in the reminders app) */
  readonly where: string;
  /** the part of the day it belongs to; none: the whole day */
  readonly phase?: QuestPhase;
  /** a game quest: what has to be open for it */
  readonly needs?: keyof QuestOpen | 'cooking';
}

/** What is open in her game (game quests come only for what she can do). */
export interface QuestOpen {
  readonly lake: boolean;
  readonly delivery: boolean;
  readonly cartelli: boolean;
}

export const SCHEDA_QUEST: Quest = { id: 'scheda', title: 'Fare una scheda della patente', where: "sull'app, poi la registri in poltrona" };
export const QUIZ_QUEST: Quest = { id: 'quiz', title: `Fare ${QUIZ_GOAL} quiz`, where: 'spesa, allenamento o scheda nel gioco (che vale 30 quiz)' };

/**
 * The quizzes of the day as she reads them: the real count, not capped at the goal, and the goal
 * said as a goal. "10/10" next to the scheda read as "10 schede" (4/12).
 */
export function quizProgress(quizzes: number): string {
  return `Quiz di oggi: ${quizzes} (obiettivo ${QUIZ_GOAL})`;
}
export const CLEANING_QUEST: Quest = { id: 'pulire', title: 'Pulire casa', where: "l'aspirapolvere è nel ripostiglio, dietro l'armadio in camera" };

/** Chores of the house, done in the game by the character (like The Sims). Ids are for ever. */
export const CHORES: readonly Quest[] = [
  { id: 'doccia', title: 'Farsi la doccia', where: 'bagno', phase: 'mattina' },
  { id: 'letto', title: 'Rifare il letto', where: 'camera', phase: 'mattina' },
  { id: 'annaffiare', title: 'Annaffiare le piante', where: 'una pianta qualsiasi', phase: 'mattina' },
  { id: 'armadio', title: "Mettere a posto l'armadio", where: 'camera', phase: 'mattina' },
  { id: 'apparecchiare', title: 'Apparecchiare la tavola', where: 'il tavolino della cucina', phase: 'mattina' },
  { id: 'chiama', title: 'Fare una telefonata', where: 'Rubrica, sul telefono', phase: 'pomeriggio' },
  { id: 'stendere', title: 'Stendere i panni', where: 'lo stendino in giardino', phase: 'pomeriggio' },
  { id: 'piatti', title: 'Lavare i piatti', where: 'il lavandino della cucina', phase: 'pomeriggio' },
  { id: 'bagno', title: 'Pulire il bagno', where: 'bagno', phase: 'pomeriggio' },
  { id: 'amica', title: "Sentire un'amica", where: 'Rubrica: chiama Dani o Anto, o rispondi in chat', phase: 'pomeriggio' },
];

/** Quests done with the game's own activities: they all go through the quizzes. */
export const GAME_QUESTS: readonly Quest[] = [
  { id: 'spesa', title: 'Fare la spesa', where: 'Patentino Delivery, sul telefono', phase: 'mattina', needs: 'delivery' },
  { id: 'cartelli', title: 'Allenarsi sui cartelli', where: 'Allenamento, sul telefono', phase: 'mattina', needs: 'cartelli' },
  { id: 'pesca', title: 'Pescare 3 pesci', where: 'il lago, oltre il portale in giardino', phase: 'pomeriggio', needs: 'lake' },
  { id: 'cucina', title: 'Cucinare un piatto da 2 stelle', where: 'ai fornelli (non "veloce")', phase: 'pomeriggio', needs: 'cooking' },
];

/** Fish to catch for the "pesca" quest. */
export const FISH_FOR_QUEST = 3;

function hash(n: number): number {
  let h = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

const isOpen = (q: Quest, open: QuestOpen) => !q.needs || q.needs === 'cooking' || open[q.needs];

/** The quests of a day: weekdays one in the morning and one in the afternoon, weekends two and two. */
export function questsForDay(day: string, weekend: boolean, open: QuestOpen): Quest[] {
  const n = dayNumber(day);
  const per = weekend ? 2 : 1;
  const picked: Quest[] = [];
  let k = 0;
  for (const phase of ['mattina', 'pomeriggio'] as const) {
    for (let i = 0; i < per; i++) {
      const gameTaken = picked.some((q) => q.needs);
      const pool = [...CHORES, ...GAME_QUESTS].filter((q) => q.phase === phase && isOpen(q, open) && !picked.includes(q) && !(gameTaken && q.needs));
      const q = pool[hash(n * 31 + k++) % pool.length];
      if (q) picked.push(q);
    }
  }
  return [SCHEDA_QUEST, QUIZ_QUEST, CLEANING_QUEST, ...picked];
}

/** What is open in this game, read from the save. */
export function questOpen(state: GameState): QuestOpen {
  const home = state.home;
  const lake = [...(home?.placed ?? []), ...(home?.backpack ?? []), ...state.parcels].some((p) => p.sprite === 'gen:portalLake');
  return { lake, delivery: state.unlocked.includes('delivery'), cartelli: state.unlocked.includes('allenamento') };
}

/** Today's quests (the game day `now`), whatever the time of day. */
export function todaysQuests(state: GameState, now: Date): Quest[] {
  return questsForDay(dayKey(now), isWeekend(now), questOpen(state));
}

/** An afternoon quest waits for the afternoon; everything else can be done now. */
const canDo = (q: Quest, phase: Phase) => !(q.phase === 'pomeriggio' && phase === 'mattina');

/**
 * Marks one of today's quests done, with its reward: null when it is not today's, is already
 * done, or waits for the afternoon. Every way of doing a quest goes through here.
 */
export function creditQuest(state: GameState, id: string, now: Date): GameState | null {
  const q = todaysQuests(state, now).find((x) => x.id === id);
  if (!q || !canDo(q, state.calendar.phase)) return null;
  const r = applyChore(state, id, now);
  return r.ok ? r.state : null;
}

/** Is this quest one of today's, and can it be done now? ('later': it waits for the afternoon) */
export function questNow(state: GameState, id: string, now: Date): 'no' | 'later' | 'yes' {
  const q = todaysQuests(state, now).find((x) => x.id === id);
  if (!q) return 'no';
  return canDo(q, state.calendar.phase) ? 'yes' : 'later';
}

/** A fish caught: it counts for "Pescare 3 pesci" when that quest can be done now. */
export function recordCatchForQuests(state: GameState, now: Date): GameState {
  if (questNow(state, 'pesca', now) !== 'yes') return state;
  const day = dayKey(now);
  const n = (state.questFish?.day === day ? state.questFish.n : 0) + 1;
  const s = { ...state, questFish: { day, n } };
  return n >= FISH_FOR_QUEST ? (creditQuest(s, 'pesca', now) ?? s) : s;
}

/**
 * The quests she sees now and whether they are done: in the morning the afternoon ones are not
 * shown yet. `now` is the game day (chores); the scheda and the quizzes, her study, follow the real
 * date (`realNow`), like the streak: a game day can last several real days.
 */
export function questStatus(state: GameState, now: Date, realNow: Date = now): (Quest & { done: boolean })[] {
  const chores = state.chores[dayKey(now)] ?? [];
  const realDay = dayKey(realNow);
  return todaysQuests(state, now)
    .filter((q) => canDo(q, state.calendar.phase))
    .map((q) => ({
      ...q,
      done: q.id === 'scheda' ? state.schede.some((s) => s.day === realDay) : q.id === 'quiz' ? quizzesOn(state, realDay) >= QUIZ_GOAL : chores.includes(q.id),
    }));
}

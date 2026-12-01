import { addQuizAnswers } from './calendar';
import type { ContactId } from './contacts';
import type { GameState } from './state';
import { dayKey, gameMinutes, minutesOf } from './time';

/**
 * The chat with him, beyond his daily messages (messages.ts):
 * - messages that react to what she does (a scheda, a new level, a new recipe): one per topic
 *   per real day, texts from the encrypted bundle;
 * - two quiz questions a day ("Amo, domanda: …"), answered once, for a few coins;
 * - replies she chooses on some of his messages.
 * Everything follows the real clock: it is him, during her real day.
 */
export interface ChatLogEntry {
  readonly id: string;
  readonly day: string;
  readonly time: string;
  readonly text: string;
  /** who wrote it (missing: him) */
  readonly from?: ContactId;
}

const hhmm = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
const LOG_KEEP = 60;

/** One message per topic per real day, in the chat of who wrote it (him unless said). */
export function addChatEntry(state: GameState, topic: string, text: string, now: Date, from: ContactId = 'lui'): GameState {
  const day = dayKey(now);
  const id = from === 'lui' ? `${day}:${topic}` : `${from}:${day}:${topic}`;
  if (state.chatLog.some((e) => e.id === id)) return state;
  const entry: ChatLogEntry = { id, day, time: hhmm(now), text, ...(from === 'lui' ? {} : { from }) };
  return { ...state, chatLog: [...state.chatLog, entry].slice(-LOG_KEEP) };
}

export const CHAT_QUIZ_SLOTS = [
  { slot: 'quiz1', time: '12:30' },
  { slot: 'quiz2', time: '19:30' },
] as const;

export function chatQuizzesDue(now: Date): { id: string; time: string }[] {
  const day = dayKey(now);
  const nowMin = gameMinutes(now);
  return CHAT_QUIZ_SLOTS.filter((s) => minutesOf(s.time) <= nowMin).map((s) => ({ id: `${day}:${s.slot}`, time: s.time }));
}

/**
 * The question of a chat quiz is drawn at random the first time it is shown, then kept: reopening
 * the chat never swaps it for an easier one.
 */
export function assignChatQuestion(state: GameState, id: string, questionId: string): GameState {
  if (state.chatQuizPick[id]) return state;
  return { ...state, chatQuizPick: { ...state.chatQuizPick, [id]: questionId } };
}

export const CHAT_QUIZ_REWARD = { right: { xp: 4, coins: 3 }, wrong: { xp: 2, coins: 1 } } as const;

export function answerChatQuiz(
  state: GameState,
  id: string,
  correct: boolean,
): { state: GameState; reward: { xp: number; coins: number } | null } {
  if (id in state.chatQuiz) return { state, reward: null };
  const reward = { ...(correct ? CHAT_QUIZ_REWARD.right : CHAT_QUIZ_REWARD.wrong) };
  const s = addQuizAnswers({ ...state, chatQuiz: { ...state.chatQuiz, [id]: correct }, xp: state.xp + reward.xp, coins: state.coins + reward.coins }, 1);
  return { state: s, reward };
}

export function pickChoice(state: GameState, messageId: string, index: number): GameState {
  if (messageId in state.chatChoices) return state;
  return { ...state, chatChoices: { ...state.chatChoices, [messageId]: index } };
}

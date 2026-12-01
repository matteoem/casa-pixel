import type { ChatLogEntry } from './chat';
import { messagesForDay, type ChatMessage, type MessagePool } from './messages';
import type { GameState } from './state';
import { dayKey } from './time';

/**
 * The people on her phone, each with a chat: him, the cousin, the friend. Ids are neutral: the
 * names, the messages and the portraits come only from the sealed content (a friend without
 * content has no chat). Each chat has its daily messages (messages.ts, the same timetable) and
 * what was written because of something that happened (chat.ts, `from`).
 */
export type ContactId = 'lui' | 'cugina' | 'amica';
export const CONTACTS: readonly ContactId[] = ['lui', 'cugina', 'amica'];

export interface Thread {
  readonly contact: ContactId;
  /** today's daily messages received so far */
  readonly messages: readonly ChatMessage[];
  /** today's messages about something that happened */
  readonly log: readonly ChatLogEntry[];
  readonly unread: number;
  readonly last: { readonly time: string; readonly text: string } | null;
}

/** The chats with something to show: his always, a friend's when her messages are there. */
export function threadsView(state: GameState, pools: Partial<Record<ContactId, MessagePool>>, now: Date): Thread[] {
  const today = dayKey(now);
  return CONTACTS.filter((c) => c === 'lui' || pools[c]).map((contact) => {
    const pool = pools[contact];
    // his ids stay as they always were (the saves know which ones she read); a friend's get her id
    const messages = pool ? messagesForDay(pool, now).map((m) => (contact === 'lui' ? m : { ...m, id: `${contact}:${m.id}` })) : [];
    const log = state.chatLog.filter((e) => (e.from ?? 'lui') === contact && e.day === today);
    const unread = [...messages.map((m) => m.id), ...log.map((e) => e.id)].filter((id) => !state.readMessages.includes(id)).length;
    const all = [...messages, ...log].map((m) => ({ time: m.time, text: m.text })).sort((a, b) => (a.time < b.time ? -1 : a.time > b.time ? 1 : 0));
    return { contact, messages, log, unread, last: all[all.length - 1] ?? null };
  });
}

/** She opened that chat: everything in it is read. */
export function markThreadRead(state: GameState, thread: Thread): GameState {
  const ids = [...thread.messages.map((m) => m.id), ...thread.log.map((e) => e.id)].filter((id) => !state.readMessages.includes(id));
  return ids.length ? { ...state, readMessages: [...state.readMessages, ...ids] } : state;
}

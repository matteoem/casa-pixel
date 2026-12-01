import { describe, expect, it } from 'vitest';
import { addChatEntry } from './chat';
import { markThreadRead, threadsView } from './contacts';
import type { MessagePool } from './messages';
import { newState } from './state';

const at = (h: number, m = 0) => new Date(2026, 11, 2, h, m);
const pool = (text: string): MessagePool => ({ slots: { mattina: { time: '09:00', weekday: [text], weekend: [text] }, sera: { time: '20:00', weekday: [`${text} sera`], weekend: [`${text} sera`] } } });

describe('the chats on her phone', () => {
  it('his chat always; a friend only when her messages are in the sealed content', () => {
    const v = threadsView(newState(), { lui: pool('ciao'), cugina: pool('ehi') }, at(10));
    expect(v.map((t) => t.contact)).toEqual(['lui', 'cugina']);
    expect(threadsView(newState(), {}, at(10)).map((t) => t.contact)).toEqual(['lui']);
  });

  it("each chat has today's messages so far, and what is still unread", () => {
    const [lui, cugina] = threadsView(newState(), { lui: pool('ciao'), cugina: pool('ehi') }, at(21));
    expect(lui!.messages.map((m) => m.text)).toEqual(['ciao', 'ciao sera']);
    expect(cugina!.messages.map((m) => m.text)).toEqual(['ehi', 'ehi sera']);
    expect(lui!.unread).toBe(2);
    expect(cugina!.last?.text).toBe('ehi sera');
  });

  it('the same slot in two chats never shares an id (read in one, still new in the other)', () => {
    const v = threadsView(newState(), { lui: pool('ciao'), cugina: pool('ehi') }, at(10));
    const s = markThreadRead(newState(), v[0]!);
    const after = threadsView(s, { lui: pool('ciao'), cugina: pool('ehi') }, at(10));
    expect(after[0]!.unread).toBe(0);
    expect(after[1]!.unread).toBe(1);
  });

  it("his ids stay as they were (the saves already know which of his messages she read)", () => {
    const [lui] = threadsView(newState(), { lui: pool('ciao') }, at(10));
    expect(lui!.messages[0]!.id).toBe('2026-12-02:mattina');
  });

  it('a message written by what happened (a visit, a scheda) goes in the chat of who wrote it, unread', () => {
    const s = addChatEntry(newState(), 'visita', 'Ero passata, non c’eri!', at(19), 'cugina');
    const [lui, cugina] = threadsView(s, { lui: pool('ciao'), cugina: pool('ehi') }, at(8));
    expect(lui!.log).toEqual([]);
    expect(cugina!.log.map((e) => e.text)).toEqual(['Ero passata, non c’eri!']);
    expect(cugina!.unread).toBe(1);
    expect(threadsView(markThreadRead(s, cugina!), { cugina: pool('ehi') }, at(8))[1]!.unread).toBe(0);
  });
});

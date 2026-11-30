import { describe, expect, it } from 'vitest';
import { quizToday } from './calendar';
import { addChatEntry, answerChatQuiz, assignChatQuestion, CHAT_QUIZ_REWARD, chatQuizzesDue, pickChoice } from './chat';
import { newState } from './state';

const at = (h: number, m = 0, d = 1) => new Date(2026, 11, d, h, m);

describe('chat: messages that react to her', () => {
  it('one message per topic per real day, newest last', () => {
    let s = addChatEntry(newState(), 'scheda', 'Brava!', at(20));
    s = addChatEntry(s, 'scheda', 'Ancora!', at(21));
    s = addChatEntry(s, 'livello', 'Livello 3!', at(21, 30));
    expect(s.chatLog.map((e) => e.text)).toEqual(['Brava!', 'Livello 3!']);
    expect(s.chatLog[0]).toMatchObject({ time: '20:00' });
    expect(addChatEntry(s, 'scheda', 'Il giorno dopo', at(20, 0, 2)).chatLog).toHaveLength(3);
  });
});

describe('chat: quiz questions from him', () => {
  it('two a day, at lunch and in the evening, once their time has come', () => {
    expect(chatQuizzesDue(at(9))).toEqual([]);
    expect(chatQuizzesDue(at(13)).map((q) => q.time)).toEqual(['12:30']);
    expect(chatQuizzesDue(at(22))).toHaveLength(2);
    expect(chatQuizzesDue(at(22))[0]?.id).not.toBe(chatQuizzesDue(at(22, 0, 2))[0]?.id);
  });

  it('the question is drawn at random the first time, then it stays (no re-rolling for an easy one)', () => {
    const id = chatQuizzesDue(at(22))[0]?.id ?? '';
    const s = assignChatQuestion(newState(), id, 'q123');
    expect(s.chatQuizPick[id]).toBe('q123');
    expect(assignChatQuestion(s, id, 'q999').chatQuizPick[id]).toBe('q123');
  });

  it('answered once: right pays more, wrong still counts as a quiz done', () => {
    const [q] = chatQuizzesDue(at(22));
    const id = q?.id ?? '';
    const right = answerChatQuiz(newState(), id, true);
    expect(right.reward).toEqual(CHAT_QUIZ_REWARD.right);
    expect(right.state.chatQuiz[id]).toBe(true);
    expect(quizToday(right.state)).toBe(1);
    expect(answerChatQuiz(right.state, id, false).reward).toBeNull();
    expect(answerChatQuiz(newState(), id, false).reward).toEqual(CHAT_QUIZ_REWARD.wrong);
  });
});

describe('chat: replies she chooses', () => {
  it('a choice is kept, and cannot be changed', () => {
    const s = pickChoice(newState(), 'msg1', 2);
    expect(s.chatChoices.msg1).toBe(2);
    expect(pickChoice(s, 'msg1', 0).chatChoices.msg1).toBe(2);
  });
});

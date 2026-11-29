import { describe, expect, it } from 'vitest';
import { decodeBank, trimBank, type RawBank } from './quizBank';

const raw = (): RawBank => ({
  metadata: { sourceListDate: '2025-04-23', sourcePage: 'https://example.org/listato' },
  chapters: [
    { id: '8', title: 'Segnali di pericolo', count: 2 },
    { id: '5', title: 'Precedenza agli incroci', count: 1 },
  ],
  questions: [
    { id: '1', text: 'Il segnale preavvisa una curva', answer: true, chapterId: '8', groupId: '10', image: 'images/a.jpg' },
    { id: '2', text: 'Il segnale obbliga a fermarsi', answer: false, chapterId: '8', groupId: '10', image: 'images/a.jpg' },
    { id: '3', text: 'Si dà precedenza a destra', answer: true, chapterId: '5', groupId: '11' },
  ],
});

describe('trimBank (import) and decodeBank (game)', () => {
  it('round-trips: what the game reads is what the dataset said', () => {
    const { bank, images } = trimBank(raw(), { '8': 2, '5': 1 });
    const game = decodeBank(bank);
    expect(game.source).toEqual({ listDate: '2025-04-23', page: 'https://example.org/listato' });
    expect(game.chapters).toEqual([
      { id: '8', title: 'Segnali di pericolo', quota: 2 },
      { id: '5', title: 'Precedenza agli incroci', quota: 1 },
    ]);
    expect(game.questions[0]).toEqual({ id: '1', text: 'Il segnale preavvisa una curva', answer: true, chapter: '8', group: '10', image: 'a.jpg' });
    expect(game.questions[2]?.image).toBeNull();
    expect(images).toEqual(['images/a.jpg']);
  });

  it('refuses a dataset whose shape changed instead of shipping a broken quiz', () => {
    const noAnswer = raw();
    (noAnswer.questions[0] as { answer: unknown }).answer = 'vero';
    expect(() => trimBank(noAnswer, { '8': 2, '5': 1 })).toThrow(/answer/);

    const orphan = raw();
    orphan.questions.push({ id: '4', text: 'x', answer: true, chapterId: '99', groupId: '12' });
    expect(() => trimBank(orphan, { '8': 2, '5': 1 })).toThrow(/chapter 99/);
  });

  it('refuses quotas that do not cover every chapter', () => {
    expect(() => trimBank(raw(), { '8': 2 })).toThrow(/quota/);
  });
});

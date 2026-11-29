import { describe, expect, it } from 'vitest';
import { messagesForDay, type MessagePool } from './messages';

const pool: MessagePool = {
  slots: {
    pranzo: { time: '13:00', weekday: ['p1', 'p2', 'p3'], weekend: ['wp1'] },
    sera: { time: '21:30', weekday: ['s1', 's2'], weekend: ['ws1', 'ws2'] },
  },
  dated: { '2026-12-25': [{ time: '10:00', text: 'buon natale' }] },
};

const d = (day: number, h: number, mi = 0) => new Date(2026, 11, day, h, mi);

describe('daily messages', () => {
  it('only messages whose time has come are received', () => {
    const at12 = messagesForDay(pool, d(1, 12));
    expect(at12).toHaveLength(0);
    const at14 = messagesForDay(pool, d(1, 14));
    expect(at14.map((m) => m.slot)).toEqual(['pranzo']);
    expect(messagesForDay(pool, d(1, 22))).toHaveLength(2);
  });

  it('the same day always gives the same messages', () => {
    expect(messagesForDay(pool, d(1, 22))).toEqual(messagesForDay(pool, d(1, 23)));
  });

  it('no repetition in a slot until its pool is used up', () => {
    const seen = [1, 2, 3].map((day) => messagesForDay(pool, d(day, 14))[0]?.text);
    expect(new Set(seen).size).toBe(3);
  });

  it('weekend uses its own pool', () => {
    const sat = messagesForDay(pool, d(5, 14));
    expect(sat[0]?.text).toBe('wp1');
  });

  it('dated messages arrive on their date', () => {
    const xmas = messagesForDay(pool, d(25, 11));
    expect(xmas.some((m) => m.text === 'buon natale')).toBe(true);
  });

  it('after midnight the evening messages of the game day are still there', () => {
    const night = messagesForDay(pool, new Date(2026, 11, 2, 1, 0));
    expect(night.map((m) => m.slot)).toEqual(['pranzo', 'sera']);
  });
});

describe('messages with replies to choose', () => {
  it('a message can carry options and his answers; plain strings still work', () => {
    const pool = {
      slots: {
        sera: {
          time: '21:00',
          weekday: [{ text: 'Hai fatto la scheda?', options: ['Sì!', 'Non ancora'], replies: ['Brava!', 'Dai che ce la fai'] }],
          weekend: ['Buonanotte'],
        },
      },
    };
    const [m] = messagesForDay(pool, new Date(2026, 11, 2, 22));
    expect(m?.text).toBe('Hai fatto la scheda?');
    expect(m?.choices).toEqual({ options: ['Sì!', 'Non ancora'], replies: ['Brava!', 'Dai che ce la fai'] });
    const [w] = messagesForDay(pool, new Date(2026, 11, 5, 22));
    expect(w?.text).toBe('Buonanotte');
    expect(w?.choices).toBeUndefined();
  });
});

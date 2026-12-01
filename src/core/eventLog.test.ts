import { describe, expect, it } from 'vitest';
import { appendEvent, formatLog, LOG_MAX, parseLog } from './eventLog';

const at = new Date('2026-12-01T10:15:30');

describe('the event log (what happened, never the personal texts)', () => {
  it('keeps the last LOG_MAX events, oldest dropped first', () => {
    let log = parseLog(null);
    for (let i = 0; i < LOG_MAX + 5; i++) log = appendEvent(log, 'room', String(i), at);
    expect(log).toHaveLength(LOG_MAX);
    expect(log[0]?.d).toBe('5');
    expect(log.at(-1)?.d).toBe(String(LOG_MAX + 4));
  });

  it('a broken stored log starts again empty instead of breaking the game', () => {
    expect(parseLog('{not json')).toEqual([]);
    expect(parseLog('{"a":1}')).toEqual([]);
  });

  it('long details are cut (an error stack must not fill the storage)', () => {
    const log = appendEvent([], 'error', 'x'.repeat(5000), at);
    expect(log[0]?.d.length).toBeLessThanOrEqual(600);
  });

  it('one line per event, with the time, to copy and send', () => {
    const log = appendEvent(appendEvent([], 'boot', 'v3', at), 'app', 'calendario', at);
    expect(formatLog(log)).toBe('01/12 10:15:30 boot v3\n01/12 10:15:30 app calendario');
  });
});

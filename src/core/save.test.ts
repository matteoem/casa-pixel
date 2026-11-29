import { describe, expect, it } from 'vitest';
import { loadState, saveState, type KeyValueStore } from './save';
import { applyScheda, newState } from './state';

function memoryStore(): KeyValueStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, get: (k) => data.get(k) ?? null, set: (k, v) => void data.set(k, v) };
}

describe('save', () => {
  it('round-trips the state', () => {
    const store = memoryStore();
    const s = applyScheda(newState(), 3, new Date(2026, 11, 1, 19)).state;
    saveState(store, s);
    expect(loadState(store)).toEqual(s);
  });

  it('starts fresh when nothing is saved or the save is corrupted', () => {
    expect(loadState(memoryStore())).toEqual(newState());
    const bad = memoryStore();
    bad.set('casa:save', '{not json');
    expect(loadState(bad)).toEqual(newState());
  });

  it('fills fields added in later versions with defaults', () => {
    const store = memoryStore();
    store.set('casa:save', JSON.stringify({ version: 1, xp: 120, coins: 30 }));
    const s = loadState(store);
    expect(s.xp).toBe(120);
    expect(s.schede).toEqual([]);
    expect(s.chores).toEqual({});
  });

  it('a store that throws (private mode) does not break the game', () => {
    const broken: KeyValueStore = {
      get: () => {
        throw new Error('denied');
      },
      set: () => {
        throw new Error('denied');
      },
    };
    expect(loadState(broken)).toEqual(newState());
    expect(() => saveState(broken, newState())).not.toThrow();
  });
});

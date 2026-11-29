import { newState, type GameState } from './state';

/** Minimal storage interface (localStorage in the game, a Map in tests). */
export interface KeyValueStore {
  get(key: string): string | null;
  set(key: string, value: string): void;
}

const KEY = 'casa:save';

/** Loads the save; missing, corrupted or unreadable storage means a fresh start, never a crash. */
export function loadState(store: KeyValueStore): GameState {
  try {
    const raw = store.get(KEY);
    if (!raw) return newState();
    const data = JSON.parse(raw) as Partial<GameState>;
    return { ...newState(), ...data, version: 1 };
  } catch {
    return newState();
  }
}

export function saveState(store: KeyValueStore, state: GameState): void {
  try {
    store.set(KEY, JSON.stringify(state));
  } catch {
    // private mode / quota: the game keeps working, progress just isn't persisted
  }
}

export function browserStore(): KeyValueStore {
  return {
    get: (k) => window.localStorage.getItem(k),
    set: (k, v) => window.localStorage.setItem(k, v),
  };
}

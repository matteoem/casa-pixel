import { pullSave, pushSave, type CloudConfig } from '../core/cloud';
import type { GameState } from '../core/state';
import { store } from './store';

/**
 * Glue between the store and the cloud copy: a backup a few seconds after every change (if a
 * token is set), and an automatic restore when the phone has no progress but the cloud does.
 */
const TOKEN_KEY = 'casa:cloud-token';
const LAST_KEY = 'casa:cloud-last';
const REPO = { owner: 'matteoem', repo: 'casa-pixel-salvataggi', path: 'save.json' } as const;

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string | null): void {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // not persisted
  }
}

export function cloudConfig(): CloudConfig | null {
  const token = read(TOKEN_KEY);
  return token ? { token, ...REPO } : null;
}

export function setCloudToken(token: string | null): void {
  write(TOKEN_KEY, token?.trim() || null);
}

export function lastBackup(): string | null {
  return read(LAST_KEY);
}

const fetchFn = (u: string, init?: RequestInit) => window.fetch(u, init);

export async function backupNow(state: GameState = store.state): Promise<boolean> {
  const cfg = cloudConfig();
  if (!cfg) return false;
  const ok = await pushSave(fetchFn, cfg, state);
  if (ok) write(LAST_KEY, new Date().toISOString());
  return ok;
}

export async function restoreFromCloud(): Promise<GameState | null> {
  const cfg = cloudConfig();
  return cfg ? pullSave(fetchFn, cfg) : null;
}

function hasProgress(s: GameState): boolean {
  return s.xp > 0 || s.schede.length > 0 || s.coins > 0;
}

let timer = 0;
let started = false;

/** Call once at startup. Resolves true if progress was restored from the cloud. */
export async function startCloudSync(): Promise<boolean> {
  if (started) return false;
  started = true;
  let restored = false;
  if (!hasProgress(store.state) && cloudConfig()) {
    const remote = await restoreFromCloud();
    if (remote && hasProgress(remote)) {
      store.set(remote);
      restored = true;
    }
  }
  let first = true;
  store.subscribe((s) => {
    if (first) {
      first = false;
      return;
    }
    window.clearTimeout(timer);
    timer = window.setTimeout(() => void backupNow(s), 4000);
  });
  return restored;
}

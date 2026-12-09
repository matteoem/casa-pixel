import { content } from '../content/bundle';
import { listFolder, pullSave, pushSave, savePath, type CloudConfig, type Device, type PushResult } from '../core/cloud';
import type { GameState } from '../core/state';
import { store } from './store';
import { PROVA } from '../devTools';

/**
 * Glue between the store and the online backup.
 * - The token comes sealed with the personal content (it turns on when the phrase is entered);
 *   a token typed in "Opzioni avanzate" takes its place.
 * - This device has its own folder and a readable name; each game its own file.
 * - A few seconds after every change the game is copied online (never over a copy with more
 *   progress: see core/cloud.ts). The last result is kept for the status line she sees.
 */
const TOKEN_KEY = 'casa:cloud-token';
const LAST_KEY = 'casa:cloud-last';
const RESULT_KEY = 'casa:cloud-esito';
const DEVICE_KEY = 'casa:dispositivo';
const REPO = { owner: 'matteoem', repo: 'casa-pixel-salvataggi' } as const;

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

function randomId(): string {
  const a = new Uint8Array(6);
  crypto.getRandomValues(a);
  return [...a].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function guessName(): string {
  const ua = navigator.userAgent;
  return /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android' : 'Computer';
}

/** This device: created once (a random id and a readable name). */
export function device(): Device {
  try {
    const saved = JSON.parse(read(DEVICE_KEY) ?? 'null') as Device | null;
    if (saved?.id) return saved;
  } catch {
    // made again below
  }
  const d = { id: randomId(), name: guessName() };
  write(DEVICE_KEY, JSON.stringify(d));
  return d;
}

export function renameDevice(name: string): void {
  write(DEVICE_KEY, JSON.stringify({ ...device(), name: name.trim() || guessName() }));
}

function token(): string | null {
  return read(TOKEN_KEY) ?? content().backup?.token ?? null;
}

/** The backup for a given file of the repo (null: no token, the backup is off). */
function configFor(path: string): CloudConfig | null {
  // the test build (npm run prova) never goes online: its games are tests, not hers
  if (PROVA) return null;
  const t = token();
  return t ? { token: t, path, ...REPO } : null;
}

export function backupOn(): boolean {
  return token() !== null;
}

/** A token typed by hand (Opzioni avanzate); null goes back to the sealed one. */
export function setCloudToken(t: string | null): void {
  write(TOKEN_KEY, t?.trim() || null);
}

export function hasManualToken(): boolean {
  return read(TOKEN_KEY) !== null;
}

export interface BackupStatus {
  readonly on: boolean;
  readonly last: string | null;
  readonly result: PushResult | null;
}

export function backupStatus(): BackupStatus {
  return { on: backupOn(), last: read(LAST_KEY), result: (read(RESULT_KEY) as PushResult | null) ?? null };
}

/** Copies the game online now. */
export async function backupNow(state: GameState = store.state): Promise<PushResult | 'off'> {
  // the dev mirror of her game is read only: it never goes online, by any road
  if (store.mirror) return 'off';
  const cfg = configFor(savePath(device(), state));
  if (!cfg) return 'off';
  const r = await pushSave(window.fetch.bind(window), cfg, state);
  write(RESULT_KEY, r);
  if (r === 'ok') write(LAST_KEY, new Date().toISOString());
  return r;
}

export interface RemoteGame {
  readonly path: string;
  readonly device: string;
  readonly state: GameState;
}

/** Every game kept online, on any device (for "Recupera una partita"). */
export async function remoteGames(): Promise<RemoteGame[]> {
  const root = configFor('salvataggi');
  if (!root) return [];
  const f = window.fetch.bind(window);
  const out: RemoteGame[] = [];
  for (const dir of (await listFolder(f, root)).filter((x) => x.type === 'dir')) {
    for (const file of (await listFolder(f, { ...root, path: dir.path })).filter((x) => x.name.endsWith('.json'))) {
      const s = await pullSave(f, { ...root, path: file.path });
      if (s) out.push({ path: file.path, device: dir.name === device().id ? 'questo dispositivo' : 'un altro dispositivo', state: s });
    }
  }
  return out.sort((a, b) => b.state.xp - a.state.xp);
}

let timer = 0;
let started = false;

/** Call once at startup: every game gets its code, then a backup a few seconds after each change. */
export function startCloudSync(): void {
  if (started || store.mirror) return;
  started = true;
  if (!store.state.saveId) store.set({ ...store.state, saveId: randomId() });
  let first = true;
  store.subscribe((s) => {
    if (first) {
      first = false;
      return;
    }
    window.clearTimeout(timer);
    timer = window.setTimeout(() => void backupNow(s), 4000);
  });
}

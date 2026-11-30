import { migrate } from './saves';
import type { GameState } from './state';

/**
 * Cloud copy of the saves: one JSON file per game in a private GitHub repo, through the contents
 * API, with a fine-grained token limited to that repo. Every write is a commit, so the repo
 * history keeps every version ever saved. All failures are soft: the game never depends on it.
 *
 * Safety: a write never replaces the copy online with one that has LESS progress (a reset, a bug)
 * — it is refused ('behind') and the copy online stays as it is.
 */
export interface CloudConfig {
  readonly token: string;
  readonly owner: string;
  readonly repo: string;
  readonly path: string;
}

/** This phone / computer: its saves go in their own folder, so two devices never overwrite each other. */
export interface Device {
  readonly id: string;
  readonly name: string;
}

export type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;
export type PushResult = 'ok' | 'behind' | 'error';

/** Where a game is kept online: the device's folder, one file per game (not per slot). */
export function savePath(device: Device, state: GameState): string {
  return `salvataggi/${device.id}/${state.saveId || 'senza-codice'}.json`;
}

function url(cfg: CloudConfig): string {
  return `https://api.github.com/repos/${cfg.owner}/${cfg.repo}/contents/${cfg.path}`;
}

function headers(cfg: CloudConfig): Record<string, string> {
  return {
    Authorization: `Bearer ${cfg.token}`,
    Accept: 'application/vnd.github+json',
    'Content-Type': 'application/json',
  };
}

function toBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

function fromBase64(b64: string): string {
  const bin = atob(b64.replace(/\s/g, ''));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

/** The remote has more progress than this state: overwriting it would lose something. */
export function isBehind(local: GameState, remote: GameState): boolean {
  return remote.xp > local.xp || remote.schede.length > local.schede.length || remote.cookXp > local.cookXp;
}

/** Writes the state, unless the copy online has more progress. */
export async function pushSave(fetchFn: FetchLike, cfg: CloudConfig, state: GameState): Promise<PushResult> {
  try {
    const res = await fetchFn(url(cfg), { headers: headers(cfg) });
    let sha: string | null = null;
    if (res.ok) {
      const file = (await res.json()) as { sha?: string; content?: string };
      sha = file.sha ?? null;
      if (file.content) {
        try {
          if (isBehind(state, migrate(JSON.parse(fromBase64(file.content))))) return 'behind';
        } catch {
          // the copy online is unreadable: it is still in the repo history; overwrite it
        }
      }
    } else if (res.status !== 404) return 'error';
    const put = await fetchFn(url(cfg), {
      method: 'PUT',
      headers: headers(cfg),
      body: JSON.stringify({
        message: `salvataggio: ${state.xp} XP, ${state.schede.length} schede, ${state.coins} monetine`,
        content: toBase64(JSON.stringify(state, null, 1)),
        ...(sha ? { sha } : {}),
      }),
    });
    return put.ok ? 'ok' : 'error';
  } catch {
    return 'error';
  }
}

/** Reads a state (brought up to date); null if there is none or anything goes wrong. */
export async function pullSave(fetchFn: FetchLike, cfg: CloudConfig): Promise<GameState | null> {
  try {
    const res = await fetchFn(url(cfg), { headers: headers(cfg) });
    if (!res.ok) return null;
    const { content } = (await res.json()) as { content?: string };
    if (!content) return null;
    return migrate(JSON.parse(fromBase64(content)));
  } catch {
    return null;
  }
}

/** The games kept online in a folder (path = 'salvataggi' lists devices, 'salvataggi/<id>' the games). */
export async function listFolder(fetchFn: FetchLike, cfg: CloudConfig): Promise<{ name: string; path: string; type: string }[]> {
  try {
    const res = await fetchFn(url(cfg), { headers: headers(cfg) });
    if (!res.ok) return [];
    const items = (await res.json()) as { name: string; path: string; type: string }[];
    return Array.isArray(items) ? items : [];
  } catch {
    return [];
  }
}

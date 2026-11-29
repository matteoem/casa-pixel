import { newState, type GameState } from './state';

/**
 * Cloud copy of the save: save.json in a private GitHub repo, through the contents API, with a
 * fine-grained token limited to that repo (typed once on her phone). Every write is a commit, so
 * the repo history is a free backup log. All failures are soft: the game never depends on it.
 */
export interface CloudConfig {
  readonly token: string;
  readonly owner: string;
  readonly repo: string;
  readonly path: string;
}

export type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;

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

async function currentSha(fetchFn: FetchLike, cfg: CloudConfig): Promise<string | null | undefined> {
  const res = await fetchFn(url(cfg), { headers: headers(cfg) });
  if (res.status === 404) return null;
  if (!res.ok) return undefined;
  return ((await res.json()) as { sha?: string }).sha ?? null;
}

/** Writes the state; true on success. */
export async function pushSave(fetchFn: FetchLike, cfg: CloudConfig, state: GameState): Promise<boolean> {
  try {
    const sha = await currentSha(fetchFn, cfg);
    if (sha === undefined) return false;
    const res = await fetchFn(url(cfg), {
      method: 'PUT',
      headers: headers(cfg),
      body: JSON.stringify({
        message: `salvataggio: ${state.xp} XP, ${state.schede.length} schede, ${state.coins} monetine`,
        content: toBase64(JSON.stringify(state, null, 1)),
        ...(sha ? { sha } : {}),
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

/** Reads the state; null if there is none or anything goes wrong. */
export async function pullSave(fetchFn: FetchLike, cfg: CloudConfig): Promise<GameState | null> {
  try {
    const res = await fetchFn(url(cfg), { headers: headers(cfg) });
    if (!res.ok) return null;
    const { content } = (await res.json()) as { content?: string };
    if (!content) return null;
    return { ...newState(), ...(JSON.parse(fromBase64(content)) as Partial<GameState>), version: 1 };
  } catch {
    return null;
  }
}

import { describe, expect, it } from 'vitest';
import { pullSave, pushSave, savePath, type CloudConfig, type FetchLike } from './cloud';
import { SAVE_VERSION } from './saves';
import { applyScheda, newState } from './state';

const cfg: CloudConfig = { token: 'tok', owner: 'me', repo: 'saves', path: 'save.json' };

/** A tiny fake of the GitHub contents API: one file, with a sha that changes on every write. */
function fakeGitHub(): { fetch: FetchLike; calls: { method: string; body?: unknown; auth?: string }[]; file: { content: string; sha: string } | null } {
  const state: { file: { content: string; sha: string } | null } = { file: null };
  const calls: { method: string; body?: unknown; auth?: string }[] = [];
  let n = 0;
  const fetch: FetchLike = async (_url, init) => {
    const method = init?.method ?? 'GET';
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    const auth = (init?.headers as Record<string, string> | undefined)?.Authorization;
    calls.push({ method, body, auth });
    if (auth !== 'Bearer tok') return new Response('{}', { status: 401 });
    if (method === 'GET') {
      return state.file ? new Response(JSON.stringify({ content: state.file.content, sha: state.file.sha }), { status: 200 }) : new Response('{}', { status: 404 });
    }
    if (state.file && body.sha !== state.file.sha) return new Response('{}', { status: 409 });
    state.file = { content: body.content, sha: `sha${++n}` };
    return new Response(JSON.stringify({ content: { sha: state.file.sha } }), { status: 201 });
  };
  return {
    fetch,
    calls,
    get file() {
      return state.file;
    },
  };
}

describe('cloud backup (GitHub contents API)', () => {
  it('never overwrites the copy online with one that has less progress (a reset must not spread)', async () => {
    const gh = fakeGitHub();
    const good = { ...applyScheda(newState(), 2, new Date(2026, 11, 1, 19)).state, xp: 300 };
    expect(await pushSave(gh.fetch, cfg, good)).toBe('ok');
    expect(await pushSave(gh.fetch, cfg, newState())).toBe('behind');
    expect((await pullSave(gh.fetch, cfg))?.xp).toBe(300);
  });

  it('an old save online is brought up to date when it comes back', async () => {
    const gh = fakeGitHub();
    const old = { version: 1, xp: 50, coins: 5 };
    await gh.fetch('x', { method: 'PUT', headers: { Authorization: 'Bearer tok' }, body: JSON.stringify({ content: btoa(JSON.stringify(old)) }) });
    const back = await pullSave(gh.fetch, cfg);
    expect([back?.version, back?.xp, back?.parcels]).toEqual([SAVE_VERSION, 50, []]);
  });

  it('each game has its own file online: a new game never collides with an old one', () => {
    expect(savePath({ id: 'abc', name: 'iPhone di Lei' }, { ...newState(), saveId: 'g1' })).toBe('salvataggi/abc/g1.json');
    expect(savePath({ id: 'abc', name: 'x' }, { ...newState(), saveId: 'g2' })).not.toBe(savePath({ id: 'abc', name: 'x' }, { ...newState(), saveId: 'g1' }));
  });

  it('first push creates the file, the next one updates it with the right sha', async () => {
    const gh = fakeGitHub();
    const s1 = applyScheda(newState(), 3, new Date(2026, 11, 1, 19)).state;
    expect(await pushSave(gh.fetch, cfg, s1)).toBe('ok');
    const s2 = applyScheda(s1, 5, new Date(2026, 11, 1, 21)).state;
    expect(await pushSave(gh.fetch, cfg, s2)).toBe('ok');
    expect(await pullSave(gh.fetch, cfg)).toEqual(s2);
  });

  it('non-ASCII text survives the round trip', async () => {
    const gh = fakeGitHub();
    const s = { ...newState(), lastGreetingDay: 'sera:è già tardi ❤️' };
    await pushSave(gh.fetch, cfg, s);
    expect((await pullSave(gh.fetch, cfg))?.lastGreetingDay).toBe('sera:è già tardi ❤️');
  });

  it('no file yet: pull gives null', async () => {
    expect(await pullSave(fakeGitHub().fetch, cfg)).toBeNull();
  });

  it('a wrong token fails softly (false / null), never throws', async () => {
    const gh = fakeGitHub();
    const bad = { ...cfg, token: 'nope' };
    expect(await pushSave(gh.fetch, bad, newState())).toBe('error');
    expect(await pullSave(gh.fetch, bad)).toBeNull();
  });

  it('network errors fail softly too', async () => {
    const offline: FetchLike = async () => {
      throw new Error('offline');
    };
    expect(await pushSave(offline, cfg, newState())).toBe('error');
    expect(await pullSave(offline, cfg)).toBeNull();
  });
});

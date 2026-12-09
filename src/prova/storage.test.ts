import { describe, expect, it } from 'vitest';
import { prefixedStorage } from './storage';

/** a minimal in-memory Storage, like the browser's */
function fakeStorage(): Storage {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, String(v)),
    removeItem: (k: string) => void m.delete(k),
    clear: () => m.clear(),
    key: (i: number) => [...m.keys()][i] ?? null,
    get length() {
      return m.size;
    },
  } as Storage;
}

describe('prefixedStorage', () => {
  it('writes under the prefix and never touches the published game keys', () => {
    const real = fakeStorage();
    real.setItem('casa:slot:1', 'hers');
    const s = prefixedStorage(real, 'casa-prova:');
    expect(s.getItem('casa:slot:1')).toBeNull();
    s.setItem('casa:slot:1', 'test');
    expect(real.getItem('casa:slot:1')).toBe('hers');
    expect(real.getItem('casa-prova:casa:slot:1')).toBe('test');
    expect(s.getItem('casa:slot:1')).toBe('test');
  });

  it('lists only its own keys, with Object.keys too (core/saves.ts)', () => {
    const real = fakeStorage();
    real.setItem('casa:registro', 'x');
    const s = prefixedStorage(real, 'casa-prova:');
    s.setItem('casa:slot:2', 'a');
    s.setItem('casa:slot:2:copia:2026-12-09', 'b');
    expect(Object.keys(s).sort()).toEqual(['casa:slot:2', 'casa:slot:2:copia:2026-12-09']);
    expect(s.length).toBe(2);
    expect([s.key(0), s.key(1)].sort()).toEqual(['casa:slot:2', 'casa:slot:2:copia:2026-12-09']);
  });

  it('clear and removeItem wipe only the test keys', () => {
    const real = fakeStorage();
    real.setItem('casa:slot:1', 'hers');
    const s = prefixedStorage(real, 'casa-prova:');
    s.setItem('a', '1');
    s.setItem('b', '2');
    s.removeItem('a');
    expect(s.getItem('a')).toBeNull();
    s.clear();
    expect(s.length).toBe(0);
    expect(real.getItem('casa:slot:1')).toBe('hers');
  });
});

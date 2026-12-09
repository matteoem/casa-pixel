/**
 * The test build lives on the same origin as the published game (<user>.github.io), so it would
 * share her localStorage keys on the same phone: in the test build every key gets a prefix.
 * A Storage look-alike over the real one, so all the code keeps calling localStorage as usual
 * (getItem/setItem/removeItem, key/length and Object.keys, used by core/saves.ts).
 */
export function prefixedStorage(real: Storage, prefix: string): Storage {
  const own = (): string[] => {
    const out: string[] = [];
    for (let i = 0; i < real.length; i++) {
      const k = real.key(i);
      if (k !== null && k.startsWith(prefix)) out.push(k.slice(prefix.length));
    }
    return out;
  };
  const api: Record<string, unknown> = {
    getItem: (k: string) => real.getItem(prefix + k),
    setItem: (k: string, v: string) => real.setItem(prefix + k, String(v)),
    removeItem: (k: string) => real.removeItem(prefix + k),
    clear: () => own().forEach((k) => real.removeItem(prefix + k)),
    key: (i: number) => own()[i] ?? null,
  };
  return new Proxy(api, {
    get: (t, k) => (k === 'length' ? own().length : typeof k === 'string' && k in t ? t[k] : typeof k === 'string' ? (real.getItem(prefix + k) ?? undefined) : undefined),
    ownKeys: () => own(),
    getOwnPropertyDescriptor: (_t, k) => {
      const v = typeof k === 'string' ? real.getItem(prefix + k) : null;
      return v === null ? undefined : { value: v, enumerable: true, configurable: true, writable: true };
    },
  }) as unknown as Storage;
}

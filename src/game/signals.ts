/**
 * Tiny signal bus: the scene and the UI announce what she did; the tutorial waits for it.
 */
export type Signal = 'moved' | 'interacted' | 'phoneOpened' | 'phoneClosed' | 'scheda' | 'cooked' | 'deliveryOpened' | 'delivered' | 'adventOpened' | 'treeClaimed';

const listeners = new Map<Signal, Set<() => void>>();

export function emit(signal: Signal): void {
  for (const l of [...(listeners.get(signal) ?? [])]) l();
}

export function on(signal: Signal, l: () => void): () => void {
  const set = listeners.get(signal) ?? new Set();
  set.add(l);
  listeners.set(signal, set);
  return () => set.delete(l);
}

/** Resolves after `signal` has fired `times` times. */
export function waitFor(signal: Signal, times = 1): Promise<void> {
  return new Promise((resolve) => {
    let n = 0;
    const off = on(signal, () => {
      n++;
      if (n >= times) {
        off();
        resolve();
      }
    });
  });
}

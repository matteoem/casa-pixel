import { describe, expect, it } from 'vitest';
import type { FishKind } from './books';
import { seeded, startTug, stepTug, TUG, type Tug } from './tug';

const KINDS: FishKind[] = ['comune', 'noncomune', 'raro', 'leggendario'];
const FRAME = 16;

/** plays a whole fight with a way of holding A; the result and how long it took (ms) */
function play(kind: FishKind, hold: (t: Tug, ms: number) => boolean, seed = 1, limit = 180_000): { t: Tug; ms: number } {
  const rng = seeded(seed);
  let t = startTug(kind, rng);
  let ms = 0;
  while (!t.outcome && ms < limit) {
    t = stepTug(t, kind, FRAME, hold(t, ms), rng);
    ms += FRAME;
  }
  return { t, ms };
}

/** she reels while it rests and lets go when it warns or pulls (the way it is meant to be played) */
const good = (t: Tug) => t.phase === 'rest';
/** the same, but a beat late: she lets go 200 ms into the pull, ignoring the warning */
const late = () => {
  let since = 0;
  return (t: Tug) => {
    since = t.phase === 'pull' ? since + FRAME : 0;
    return t.phase !== 'pull' || since < 200;
  };
};

describe('Tira e molla', () => {
  it('played well, every fish comes up and the line never breaks', () => {
    for (const kind of KINDS)
      for (let seed = 1; seed <= 20; seed++) {
        const r = play(kind, good, seed);
        expect(r.t.outcome, `${kind} seed ${seed}`).toBe('landed');
      }
  });

  it('a beat late is still fine: the warning is a help, not a test', () => {
    for (const kind of KINDS)
      for (let seed = 1; seed <= 10; seed++) expect(play(kind, late(), seed).t.outcome, `${kind} seed ${seed}`).toBe('landed');
  });

  it('the rarer, the longer: a few seconds for a common one, under a minute for a legendary', () => {
    const avg = (kind: FishKind) => {
      let sum = 0;
      for (let seed = 1; seed <= 20; seed++) sum += play(kind, good, seed).ms;
      return sum / 20;
    };
    const times = KINDS.map(avg);
    for (let i = 1; i < times.length; i++) expect(times[i]).toBeGreaterThan(times[i - 1]!);
    expect(times[0]).toBeGreaterThan(4000);
    expect(times[0]).toBeLessThan(15000);
    expect(times[3]).toBeLessThan(60000);
  });

  it('holding A all the time: a common one forgives it, the others break the line', () => {
    expect(play('comune', () => true).t.outcome).toBe('landed');
    for (const kind of KINDS.slice(1))
      for (let seed = 1; seed <= 10; seed++) expect(play(kind, () => true, seed).t.outcome, `${kind} seed ${seed}`).toBe('snapped');
  });

  it('no timer: doing nothing, the fish never gets away and the line never breaks', () => {
    for (const kind of KINDS) {
      const r = play(kind, () => false, 3, 300_000);
      expect(r.t.outcome).toBeNull();
      expect(r.t.distance).toBeLessThanOrEqual(1);
      expect(r.t.tension).toBe(0);
    }
  });

  it('the rarer, the stronger and the sneakier: stronger pulls, shorter warnings, more feints', () => {
    for (let i = 1; i < KINDS.length; i++) {
      const a = TUG[KINDS[i - 1]!];
      const b = TUG[KINDS[i]!];
      expect(b.strength).toBeGreaterThan(a.strength);
      expect(b.warn).toBeLessThan(a.warn);
      expect(b.feint).toBeGreaterThanOrEqual(a.feint);
    }
    expect(TUG.comune.feint).toBe(0);
  });

  it('a pull tires it: the longer it has pulled, the weaker it gets', () => {
    const rng = seeded(5);
    let t = startTug('raro', rng);
    let ms = 0;
    while (ms < 20000) {
      t = stepTug(t, 'raro', FRAME, good(t), rng);
      ms += FRAME;
      if (t.outcome) break;
    }
    expect(t.tired).toBeGreaterThan(0);
    expect(t.tired).toBeLessThanOrEqual(1);
  });

  it('pure, and within bounds at every step', () => {
    const rng = seeded(9);
    const t0 = startTug('leggendario', rng);
    const copy = JSON.stringify(t0);
    let t = t0;
    for (let i = 0; i < 4000 && !t.outcome; i++) {
      t = stepTug(t, 'leggendario', FRAME, i % 90 < 50, rng);
      expect(t.tension).toBeGreaterThanOrEqual(0);
      expect(t.distance).toBeGreaterThanOrEqual(0);
      expect(t.distance).toBeLessThanOrEqual(1);
    }
    expect(JSON.stringify(t0)).toBe(copy);
  });

  it('every pull is counted when it starts (the scene shakes once per pull, never more)', () => {
    const rng = seeded(2);
    let t = startTug('noncomune', rng);
    let starts = 0;
    for (let i = 0; i < 2000 && !t.outcome; i++) {
      const next = stepTug(t, 'noncomune', FRAME, false, rng);
      if (next.phase === 'pull' && t.phase !== 'pull') starts++;
      t = next;
    }
    expect(t.pulls).toBe(starts);
    expect(starts).toBeGreaterThan(3);
  });
});

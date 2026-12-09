import { describe, expect, it } from 'vitest';
import type { FishKind } from './books';
import { seeded, startTug, stepTug, TUG, type Tug } from './tug';

const KINDS: FishKind[] = ['comune', 'noncomune', 'raro', 'leggendario'];
const FRAME = 16;

/** plays a whole fight with a way of holding A; the result and how long it took (ms) */
function play(kind: FishKind, hold: (t: Tug, ms: number) => boolean, seed = 1, limit = 180_000, easy = false): { t: Tug; ms: number } {
  const rng = seeded(seed);
  let t = startTug(kind, rng, easy);
  let ms = 0;
  while (!t.outcome && ms < limit) {
    t = stepTug(t, kind, FRAME, hold(t, ms), rng);
    ms += FRAME;
  }
  return { t, ms };
}

/**
 * She watches the line (9/12): reels while it rests and the line is not too taut, lets go to let it
 * slacken and at the warning; every change of mind comes 150-400 ms late, as a person's.
 */
const attentive = (seed: number) => {
  const r = seeded(seed * 7919);
  let doing = true;
  let want = true;
  let lag = 0;
  return (t: Tug) => {
    // as a person reads the meter: lets go when it reaches the red (top 3 of 10), reels again at half
    const now = t.phase === 'rest' && t.tension < (doing ? 0.7 : 0.5);
    if (now !== want) {
      want = now;
      lag = 150 + 250 * r();
    }
    if (lag > 0) lag -= FRAME;
    else doing = want;
    return doing;
  };
};
/** she presses at random, without looking: on and off every 150-600 ms */
const masher = (seed: number) => {
  const r = seeded(seed * 104729);
  let on = false;
  let left = 0;
  return () => {
    left -= FRAME;
    if (left <= 0) {
      on = !on;
      left = 150 + 450 * r();
    }
    return on;
  };
};
const SEEDS = 200;
const winRate = (kind: FishKind, way: (seed: number) => (t: Tug) => boolean, easy = false) => {
  let won = 0;
  for (let seed = 1; seed <= SEEDS; seed++) if (play(kind, way(seed), seed, 180_000, easy).t.outcome === 'landed') won++;
  return won / SEEDS;
};

describe('Tira e molla', () => {
  it('letting go during a pull, the line tightens but never past half the meter (the developer, 9/12: "it goes almost to the top by itself")', () => {
    for (const kind of KINDS)
      for (let seed = 1; seed <= 20; seed++) {
        const rng = seeded(seed);
        let t = startTug(kind, rng);
        let top = 0;
        for (let i = 0; i < 4000 && !t.outcome; i++) {
          t = stepTug(t, kind, FRAME, false, rng);
          top = Math.max(top, t.tension);
        }
        expect(top, `${kind} seed ${seed}`).toBeLessThanOrEqual(0.5);
      }
  });

  it('pressing A just as a pull starts, the line holds long enough to notice and let go (400 ms)', () => {
    for (const kind of KINDS)
      for (let seed = 1; seed <= 20; seed++) {
        const rng = seeded(seed);
        let t = startTug(kind, rng);
        // let it pull once, letting go, then press at the start of the next pull
        let pulls = 0;
        while (!t.outcome && pulls < 2) {
          const next = stepTug(t, kind, FRAME, false, rng);
          if (next.phase === 'pull' && t.phase !== 'pull') pulls++;
          t = next;
        }
        let held = 0;
        while (!t.outcome && t.phase === 'pull' && held < 400) {
          t = stepTug(t, kind, FRAME, true, rng);
          held += FRAME;
        }
        expect(t.outcome, `${kind} seed ${seed}: broke after ${held} ms`).not.toBe('snapped');
      }
  });

  it('watching the line she lands almost all of them: the hard part is understanding, not reflexes (9/12)', () => {
    for (const kind of KINDS) expect(winRate(kind, attentive), kind).toBeGreaterThanOrEqual(0.9);
  });

  it('pressing at random, without understanding, she almost never lands one (the developer, 9/12)', () => {
    for (const kind of KINDS) expect(winRate(kind, masher), kind).toBeLessThanOrEqual(0.15);
  });

  it('holding A all the time breaks the line, whatever the fish', () => {
    for (const kind of KINDS)
      for (let seed = 1; seed <= 20; seed++) expect(play(kind, () => true, seed).t.outcome, `${kind} seed ${seed}`).toBe('snapped');
  });

  it('the rarer, the longer: 10-25 s for a common one, under 40 s for a legendary', () => {
    const avg = (kind: FishKind) => {
      let sum = 0;
      let n = 0;
      for (let seed = 1; seed <= 40; seed++) {
        const r = play(kind, attentive(seed), seed);
        if (r.t.outcome === 'landed') (sum += r.ms), n++;
      }
      return sum / n;
    };
    const times = KINDS.map(avg);
    for (let i = 1; i < times.length; i++) expect(times[i]).toBeGreaterThan(times[i - 1]!);
    expect(times[0]).toBeGreaterThan(10000);
    expect(times[0]).toBeLessThan(25000);
    expect(times[3]).toBeLessThan(40000);
  });

  it('after two broken lines in a row the next fight is a little kinder, without saying so', () => {
    const rules = (easy: boolean) => {
      const rng = seeded(4);
      let t = startTug('leggendario', rng, easy);
      while (t.phase !== 'warn') t = stepTug(t, 'leggendario', FRAME, false, rng);
      return t.left;
    };
    expect(rules(true)).toBeGreaterThan(rules(false));
    for (const kind of KINDS) expect(winRate(kind, attentive, true), kind).toBeGreaterThanOrEqual(winRate(kind, attentive));
  });

  it('no timer: doing nothing, the fish never gets away and the line never breaks', () => {
    for (const kind of KINDS) {
      const r = play(kind, () => false, 3, 300_000);
      expect(r.t.outcome).toBeNull();
      expect(r.t.distance).toBeLessThanOrEqual(1);
      expect(r.t.tension).toBeLessThan(1);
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
    expect(TUG.comune.feint).toBeGreaterThan(0);
  });

  it('a pull tires it: the longer it has pulled, the weaker it gets', () => {
    const rng = seeded(5);
    let t = startTug('raro', rng);
    const hold = attentive(5);
    let ms = 0;
    while (ms < 20000) {
      t = stepTug(t, 'raro', FRAME, hold(t), rng);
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

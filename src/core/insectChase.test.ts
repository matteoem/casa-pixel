import { describe, expect, it } from 'vitest';
import type { FishKind } from './books';
import { BOX, CHASE, HEAL_STREAK, chart, followShare, judgeTap, missed, resolveNote, startBattle, tapGrade, trailGrade, trailHead, trailResult, type Note } from './insectChase';

const KINDS: FishKind[] = ['comune', 'noncomune', 'raro', 'leggendario'];
const tap = (over: Partial<Note> = {}): Note => ({ kind: 'tap', at: 2000, x: 100, y: 80, ...over });

describe('the chart of a chase (Segui il volo)', () => {
  it('is the same with the same seed, and changes with another', () => {
    expect(chart('raro', 7)).toEqual(chart('raro', 7));
    expect(chart('raro', 7)).not.toEqual(chart('raro', 8));
  });

  it('has just enough notes to end: the life, the hearts but one, and the hearts that can come back', () => {
    for (const k of KINDS) expect(chart(k, 1)).toHaveLength(CHASE[k].hp + CHASE[k].hearts - 1 + Math.floor((CHASE[k].hp - 1) / HEAL_STREAK));
  });

  it('the trails grow with the rarity, within the table', () => {
    for (const k of KINDS)
      for (let seed = 0; seed < 40; seed++) {
        const n = chart(k, seed).filter((x) => x.kind === 'trail').length;
        expect(n).toBeGreaterThanOrEqual(CHASE[k].trails[0]);
        expect(n).toBeLessThanOrEqual(CHASE[k].trails[1]);
      }
  });

  it('every note and every trail stays inside the box, away from its edges', () => {
    for (const k of KINDS)
      for (let seed = 0; seed < 40; seed++)
        for (const n of chart(k, seed))
          for (const p of [{ x: n.x, y: n.y }, ...(n.path ?? [])]) {
            expect(p.x).toBeGreaterThanOrEqual(BOX.margin);
            expect(p.x).toBeLessThanOrEqual(BOX.w - BOX.margin);
            expect(p.y).toBeGreaterThanOrEqual(BOX.top + BOX.margin);
            expect(p.y).toBeLessThanOrEqual(BOX.h - BOX.margin);
          }
  });

  it('leaves the time of the ring before the first note, and the gap of the rarity between notes', () => {
    for (const k of KINDS) {
      const c = chart(k, 3);
      expect(c[0]!.at).toBeGreaterThanOrEqual(CHASE[k].approach);
      for (let i = 1; i < c.length; i++) expect(c[i]!.at - (c[i - 1]!.at + (c[i - 1]!.length ?? 0))).toBeGreaterThanOrEqual(CHASE[k].gap);
    }
  });

  it('a common one is short, a legendary one longer (seconds)', () => {
    const end = (k: FishKind) => {
      const c = chart(k, 5);
      const last = c[c.length - 1]!;
      return (last.at + (last.length ?? 0)) / 1000;
    };
    expect(end('comune')).toBeLessThan(10);
    expect(end('leggendario')).toBeGreaterThan(end('raro'));
    expect(end('leggendario')).toBeLessThan(30);
  });
});

describe('judging a tap', () => {
  const w = CHASE.comune.window;
  it('on the circle, in time: taken', () => {
    expect(judgeTap(tap(), 'comune', 2000, { x: 100, y: 80 })).toBe('preso');
    expect(judgeTap(tap(), 'comune', 2000 + w, { x: 100 + CHASE.comune.radius - 1, y: 80 })).toBe('preso');
    expect(judgeTap(tap(), 'comune', 2000 - w, { x: 100, y: 80 })).toBe('preso');
  });
  it('a bit too early: missed (or pressing A all the time would win)', () => {
    expect(judgeTap(tap(), 'comune', 2000 - w - 1, { x: 100, y: 80 })).toBe('presto');
  });
  it('far too early, or away from the circle: nothing happens (a tap on the scenery does not count)', () => {
    expect(judgeTap(tap(), 'comune', 2000 - 3 * w, { x: 100, y: 80 })).toBe('niente');
    expect(judgeTap(tap(), 'comune', 2000, { x: 100 + CHASE.comune.radius + 1, y: 80 })).toBe('niente');
  });
  it('with the A button there is no point: only the time counts', () => {
    expect(judgeTap(tap(), 'comune', 2000)).toBe('preso');
    expect(judgeTap(tap(), 'comune', 2000 - w - 1)).toBe('presto');
  });
  it('a note goes by once its window is over', () => {
    expect(missed(tap(), 'comune', 2000 + w)).toBe(false);
    expect(missed(tap(), 'comune', 2000 + w + 1)).toBe(true);
  });
  it('the window is narrower the rarer it is', () => {
    expect(CHASE.leggendario.window).toBeLessThan(CHASE.raro.window);
    expect(CHASE.raro.window).toBeLessThan(CHASE.comune.window);
  });
});

describe('following a trail', () => {
  const trail: Note = { kind: 'trail', at: 1000, x: 50, y: 80, length: 800, path: [{ x: 50, y: 80 }, { x: 90, y: 80 }, { x: 130, y: 80 }] };
  const along = (down: (t: number) => boolean, near = true, step = 50) =>
    Array.from({ length: 800 / step + 1 }, (_, i) => {
      const t = 1000 + i * step;
      const h = trailHead(trail, t);
      return { t, down: down(t), point: near ? h : { x: h.x, y: h.y + 40 } };
    });

  it('the head goes from the start to the end of the path', () => {
    expect(trailHead(trail, 1000)).toEqual({ x: 50, y: 80 });
    expect(trailHead(trail, 1400)).toEqual({ x: 90, y: 80 });
    expect(trailHead(trail, 1800)).toEqual({ x: 130, y: 80 });
    expect(trailHead(trail, 5000)).toEqual({ x: 130, y: 80 });
  });
  it('held on the head all the way: followed', () => {
    expect(trailResult(trail, 'comune', along(() => true))).toBe(true);
  });
  it('let go halfway: lost', () => {
    expect(trailResult(trail, 'comune', along((t) => t < 1400))).toBe(false);
  });
  it('held but away from the head: lost', () => {
    expect(trailResult(trail, 'comune', along(() => true, false))).toBe(false);
  });
  it('with the A button held there is no point: holding is enough', () => {
    const held = along(() => true).map(({ t, down }) => ({ t, down }));
    expect(trailResult(trail, 'comune', held)).toBe(true);
  });
});

describe('the chase itself', () => {
  it('every note taken takes one life away; at zero the insect is in the net', () => {
    let b = startBattle('comune');
    for (let i = 0; i < CHASE.comune.hp - 1; i++) b = resolveNote(b, true);
    expect(b.outcome).toBeNull();
    b = resolveNote(b, true);
    expect(b).toMatchObject({ hp: 0, outcome: 'preso' });
  });
  it('every note missed costs a heart; with none left it flies away', () => {
    let b = startBattle('raro');
    for (let i = 0; i < CHASE.raro.hearts; i++) b = resolveNote(b, false);
    expect(b).toMatchObject({ hearts: 0, outcome: 'volato' });
  });
  it('once it is over, nothing changes', () => {
    let b = startBattle('comune');
    for (let i = 0; i < CHASE.comune.hp; i++) b = resolveNote(b, true);
    expect(resolveNote(b, false)).toEqual(b);
  });
  it('the chart always lasts long enough to end, however it goes', () => {
    for (const k of KINDS) {
      // the worst case for length: every miss but the last, then all hits
      let b = startBattle(k);
      const notes = chart(k, 9);
      let i = 0;
      for (; i < CHASE[k].hearts - 1; i++) b = resolveNote(b, false);
      for (; b.outcome === null && i < notes.length; i++) b = resolveNote(b, true);
      expect(b.outcome).toBe('preso');
    }
  });
});


describe('the channels (the sliders of osu!)', () => {
  it('are curves of many points, not three dots', () => {
    for (let seed = 0; seed < 20; seed++)
      for (const n of chart('comune', seed).filter((x) => x.kind === 'trail')) expect(n.path!.length).toBeGreaterThan(8);
  });
  it('are long enough to see and follow (60-100 px from start to end, mostly)', () => {
    const lengths = Array.from({ length: 40 }, (_, s) => chart('leggendario', s))
      .flat()
      .filter((n) => n.kind === 'trail')
      .map((n) => Math.hypot(n.path!.at(-1)!.x - n.x, n.path!.at(-1)!.y - n.y));
    expect(lengths.filter((d) => d >= 55).length / lengths.length).toBeGreaterThan(0.9);
  });
  it('the insect really flies: notes spread over the field, not huddled in the middle', () => {
    const hops = Array.from({ length: 40 }, (_, s) => chart('comune', s)).flatMap((c) =>
      c.slice(1).map((n, i) => {
        const prev = c[i]!;
        const from = prev.path && !prev.repeats ? prev.path.at(-1)! : prev;
        return Math.hypot(n.x - from.x, n.y - from.y);
      }),
    );
    expect(hops.filter((d) => d >= 33).length / hops.length).toBeGreaterThan(0.9);
  });
  it('turn back only for the rare and the legendary ones', () => {
    const repeats = (k: FishKind) => Array.from({ length: 40 }, (_, s) => chart(k, s).filter((n) => n.repeats).length).reduce((a, b) => a + b, 0);
    expect(repeats('comune')).toBe(0);
    expect(repeats('noncomune')).toBe(0);
    expect(repeats('leggendario')).toBeGreaterThan(0);
  });
  it('one that turns back lasts twice, and its head ends where it started', () => {
    const n: Note = { kind: 'trail', at: 0, x: 0, y: 0, length: 2000, repeats: 1, path: [{ x: 0, y: 0 }, { x: 100, y: 0 }] };
    expect(trailHead(n, 1000)).toEqual({ x: 100, y: 0 });
    expect(trailHead(n, 1500)).toEqual({ x: 50, y: 0 });
    expect(trailHead(n, 2000)).toEqual({ x: 0, y: 0 });
  });
});

describe('what she sees on every note (feedback, 4/12)', () => {
  const w = CHASE.comune.window;
  it('a tap taken is "perfetto" in the middle half of its window, "bene" at its edges', () => {
    expect(tapGrade(tap(), 'comune', 2000)).toBe('perfetto');
    expect(tapGrade(tap(), 'comune', 2000 - w / 2)).toBe('perfetto');
    expect(tapGrade(tap(), 'comune', 2000 + w / 2 + 1)).toBe('bene');
    expect(tapGrade(tap(), 'comune', 2000 - w)).toBe('bene');
  });

  const trail: Note = { kind: 'trail', at: 1000, x: 50, y: 80, length: 800, path: [{ x: 50, y: 80 }, { x: 130, y: 80 }] };
  const sample = (t: number, on: boolean) => {
    const h = trailHead(trail, t);
    return { t, down: true, point: on ? h : { x: h.x, y: h.y + 40 } };
  };
  it('while following: the share so far and whether she is on the head right now', () => {
    const half = [sample(1000, true), sample(1100, true), sample(1200, false), sample(1300, false)];
    expect(followShare(trail, 'comune', half)).toEqual({ share: 0.5, on: false });
    expect(followShare(trail, 'comune', [...half, sample(1400, true)])).toMatchObject({ on: true });
    expect(followShare(trail, 'comune', [])).toEqual({ share: 0, on: false });
  });
  it('samples off the trail time do not count (before its start)', () => {
    expect(followShare(trail, 'comune', [sample(900, false), sample(1000, true)])).toEqual({ share: 1, on: true });
  });
  it('the live share and the final verdict are the same sum: followed iff the share reaches the bar', () => {
    const all = Array.from({ length: 17 }, (_, i) => sample(1000 + i * 50, i % 4 !== 0));
    expect(trailResult(trail, 'comune', all)).toBe(followShare(trail, 'comune', all).share >= 0.75);
  });
  it('a trail followed almost all the way is "perfetto", otherwise "bene"', () => {
    const all = Array.from({ length: 17 }, (_, i) => sample(1000 + i * 50, true));
    expect(trailGrade(trail, 'comune', all)).toBe('perfetto');
    const most = all.map((s, i) => (i < 3 ? sample(s.t, false) : s));
    expect(trailGrade(trail, 'comune', most)).toBe('bene');
  });
});

describe('a heart back for 3 "Perfetto!" in a row (4/12)', () => {
  const perfects = (b: ReturnType<typeof startBattle>, n: number) => {
    for (let i = 0; i < n; i++) b = resolveNote(b, true, true);
    return b;
  };
  it('three perfect notes in a row give back a heart she had lost', () => {
    let b = resolveNote(startBattle('leggendario'), false);
    expect(b.hearts).toBe(CHASE.leggendario.hearts - 1);
    b = perfects(b, 2);
    expect(b.hearts).toBe(CHASE.leggendario.hearts - 1);
    b = perfects(b, 1);
    expect(b).toMatchObject({ hearts: CHASE.leggendario.hearts, streak: 0, healed: true });
  });
  it('a "Bene" or a miss breaks the run', () => {
    let b = resolveNote(startBattle('leggendario'), false);
    b = resolveNote(resolveNote(perfects(b, 2), true, false), true, true);
    expect(b.hearts).toBe(CHASE.leggendario.hearts - 1);
    expect(b.streak).toBe(1);
    b = resolveNote(perfects(b, 1), false);
    expect(b.streak).toBe(0);
  });
  it('never more hearts than at the start: with all of them the run just starts again', () => {
    const b = perfects(startBattle('leggendario'), 3);
    expect(b).toMatchObject({ hearts: CHASE.leggendario.hearts, streak: 0, healed: false });
  });
  it('the chart lasts long enough even when hearts come back', () => {
    for (const k of KINDS) {
      // the longest chase: every run of 3 perfects heals a heart lost just before it
      let b = startBattle(k);
      let i = 0;
      const notes = chart(k, 4);
      while (b.outcome === null && i < notes.length) {
        if (b.streak === 0 && b.hearts === CHASE[k].hearts) b = resolveNote(b, false);
        else b = resolveNote(b, true, true);
        i++;
      }
      // she always has a heart left and keeps hitting: she must get it before the notes run out
      expect(b.outcome).toBe('preso');
    }
  });
});

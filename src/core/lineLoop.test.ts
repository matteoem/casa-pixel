import { describe, expect, it } from 'vitest';
import type { FishKind } from './books';
import {
  FIELD, findLoop, HEARTS, inside, LINE_LOOP, polyArea, QUIET_MS, RESURFACE_AWAY, SAFE_MS, seeded, startLoop, stepLoop,
  type Hazard, type LoopFight, type Point,
} from './lineLoop';

const KINDS: FishKind[] = ['comune', 'noncomune', 'raro', 'leggendario'];

/** a fight with the fish put somewhere (steps of 0 ms don't move it) and no hazard coming */
function still(kind: FishKind, at: Point, extra = false): LoopFight {
  const f = startLoop(kind, seeded(1), extra);
  return { ...f, fish: { ...f.fish, x: at.x, y: at.y }, nextHazard: Infinity };
}

/** draws the points one by one, with 0 ms between them (nothing moves, nothing fades) */
function draw(f: LoopFight, kind: FishKind, pts: Point[]): LoopFight {
  for (const p of pts) f = stepLoop(f, kind, 0, p, seeded(2));
  return f;
}

/** a closed ring of points around c, a bit past the start so it closes */
function ring(c: Point, rx: number, ry = rx, n = 40, over = 0.15): Point[] {
  return Array.from({ length: Math.round(n * (1 + over)) + 1 }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return { x: c.x + Math.cos(a) * rx, y: c.y + Math.sin(a) * ry };
  });
}

describe('closing a loop (geometry)', () => {
  it('a line that crosses itself closes the loop it made', () => {
    const line = [{ x: 0, y: 0 }, { x: 20, y: 0 }, { x: 20, y: 20 }, { x: 10, y: 20 }];
    const poly = findLoop(line, { x: 10, y: -5 });
    expect(poly).not.toBeNull();
    expect(polyArea(poly!)).toBeCloseTo(200, 0);
  });
  it('the tip back near an old point closes it too, but only after a real stretch of line', () => {
    const square = [{ x: 0, y: 0 }, { x: 20, y: 0 }, { x: 20, y: 20 }, { x: 0, y: 20 }];
    expect(findLoop(square, { x: 1, y: 3 })).not.toBeNull();
    expect(findLoop([{ x: 0, y: 0 }, { x: 3, y: 0 }], { x: 1, y: 1 })).toBeNull();
  });
  it('a line that does not cross itself closes nothing', () => {
    expect(findLoop([{ x: 0, y: 0 }, { x: 20, y: 0 }, { x: 40, y: 5 }], { x: 60, y: 0 })).toBeNull();
  });
  it('forgiving: a crooked line crossing itself twice closes the loop that holds the fish, not the little curl', () => {
    const line = [{ x: 0, y: 0 }, { x: 50, y: 0 }, { x: 50, y: 50 }, { x: 10, y: 50 }, { x: 10, y: 20 }, { x: 30, y: 20 }, { x: 30, y: 40 }];
    const fish = { x: 40, y: 25 };
    const poly = findLoop(line, { x: 20, y: -10 }, fish);
    expect(poly).not.toBeNull();
    expect(inside(fish, poly!)).toBe(true);
    // without a fish to look for, the most recent loop: the little curl
    expect(inside(fish, findLoop(line, { x: 20, y: -10 })!)).toBe(false);
  });
});

describe('Giro di lenza v2: the rules', () => {
  const c = { x: 136, y: 95 };

  it('a loop round the fish fills the bar by its share, however wide or crooked', () => {
    let f = draw(still('comune', c), 'comune', ring(c, 25));
    expect(f.bar).toBeCloseTo(LINE_LOOP.comune.gain);
    expect(f.last?.kind).toBe('loop');
    // a huge oval round the whole water counts too (no "troppo largo" any more)
    f = draw(stepLoop(f, 'comune', 0, null, seeded(3)), 'comune', ring(c, 110, 60, 120));
    expect(f.counts.loops).toBe(2);
    // a wobbly, crooked one
    const wobbly = ring(c, 22, 30, 50, 0.2).map((p, i) => ({ x: p.x + ((i * 7) % 5) - 2, y: p.y + ((i * 3) % 7) - 3 }));
    f = draw(stepLoop(f, 'comune', 0, null, seeded(4)), 'comune', wobbly);
    expect(f.counts.loops).toBe(3);
  });

  it('a loop that does not hold the fish does nothing', () => {
    const f = draw(still('comune', c), 'comune', ring({ x: 60, y: 60 }, 15));
    expect(f.bar).toBe(0);
    expect(f.last).toBeNull();
  });

  it('the bar drains when nothing closes for a second, with the finger up too', () => {
    let f = { ...still('comune', c), bar: 0.5 };
    for (let ms = 0; ms < QUIET_MS; ms += 100) f = stepLoop(f, 'comune', 100, null, seeded(5));
    expect(f.bar).toBe(0.5);
    f = stepLoop(f, 'comune', 1000, null, seeded(5));
    expect(f.bar).toBeCloseTo(0.5 - LINE_LOOP.comune.drain);
  });

  it('it does not drain while the fish attacks (lifting the finger then is right)', () => {
    const f0 = { ...still('comune', c), bar: 0.5, sinceLoop: 5000 };
    const f = stepLoop({ ...f0, fish: { ...f0.fish, phase: 'tell', left: 2000 } }, 'comune', 500, null, seeded(5));
    expect(f.bar).toBe(0.5);
  });

  it('with the finger down it drains only after a second with no loop', () => {
    let f = { ...still('comune', c), bar: 0.5 };
    const tip = { x: 40, y: 140 };
    for (let ms = 0; ms < QUIET_MS; ms += 100) f = stepLoop(f, 'comune', 100, tip, seeded(6));
    expect(f.bar).toBe(0.5);
    for (let ms = 0; ms < 1000; ms += 100) f = stepLoop(f, 'comune', 100, tip, seeded(6));
    expect(f.bar).toBeLessThan(0.5);
  });

  it('the fish touching the live line breaks it: a heart, a chunk of the bar, the line gone, a moment safe', () => {
    let f = { ...still('comune', c), bar: 0.5 };
    f = draw(f, 'comune', [{ x: c.x - 20, y: c.y }, { x: c.x + 20, y: c.y }]);
    expect(f.hearts).toBe(HEARTS - 1);
    expect(f.bar).toBeCloseTo(0.5 - LINE_LOOP.comune.snapLoss);
    expect(f.line).toHaveLength(0);
    expect(f.last).toMatchObject({ kind: 'snap', by: 'fish' });
    f = draw(f, 'comune', [{ x: c.x - 20, y: c.y + 1 }, { x: c.x + 20, y: c.y + 1 }]);
    expect(f.hearts).toBe(HEARTS - 1);
    expect(SAFE_MS).toBeGreaterThan(0);
  });

  it('three hearts, four after two fish escaped in a row (said nowhere); at zero it escapes', () => {
    expect(startLoop('raro', seeded(1)).hearts).toBe(3);
    expect(startLoop('raro', seeded(1), true).hearts).toBe(4);
    const f = draw({ ...still('comune', c), hearts: 1 }, 'comune', [{ x: c.x - 20, y: c.y }, { x: c.x + 20, y: c.y }]);
    expect(f.outcome).toBe('escaped');
  });

  it('a full bar: landed', () => {
    const f = draw({ ...still('comune', c), bar: 1 - LINE_LOOP.comune.gain / 2 }, 'comune', ring(c, 25));
    expect(f.outcome).toBe('landed');
  });

  it('a fish under water cannot be looped, and does not break the line', () => {
    const f0 = still('raro', c);
    const under = { ...f0, fish: { ...f0.fish, phase: 'under' as const, left: 5000 } };
    const f = draw(under, 'raro', [{ x: c.x - 20, y: c.y }, ...ring(c, 25)]);
    expect(f.bar).toBe(0);
    expect(f.hearts).toBe(HEARTS);
  });

  it('a whirlpool breaks the line drawn over it, but only once it bites', () => {
    const whirl: Hazard = { kind: 'whirl', x: 60, y: 60, vx: 0, vy: 0, r: 16, warn: 500, live: 2000 };
    const far = { x: 220, y: 130 };
    let f = draw({ ...still('leggendario', far), hazards: [whirl] }, 'leggendario', [{ x: 40, y: 60 }, { x: 80, y: 60 }]);
    expect(f.hearts).toBe(HEARTS);
    f = draw({ ...still('leggendario', far), hazards: [{ ...whirl, warn: 0 }] }, 'leggendario', [{ x: 40, y: 60 }, { x: 80, y: 60 }]);
    expect(f.hearts).toBe(HEARTS - 1);
    expect(f.last).toMatchObject({ kind: 'snap', by: 'whirl' });
  });

  it('a wave breaks the line it crosses', () => {
    const wave: Hazard = { kind: 'wave', x: 100, y: 0, vx: 90, vy: 0, r: 4, warn: 0, live: 0 };
    const f = draw({ ...still('leggendario', { x: 220, y: 130 }), hazards: [wave] }, 'leggendario', [{ x: 90, y: 60 }, { x: 110, y: 70 }]);
    expect(f.last).toMatchObject({ kind: 'snap', by: 'wave' });
  });

  it('the legendary rages at half bar', () => {
    const f = draw({ ...still('leggendario', c), bar: 0.49 }, 'leggendario', ring(c, 25));
    expect(f.raging).toBe(true);
    expect(f.last?.kind).toBe('rage');
    expect(LINE_LOOP.leggendario.rage!.speed).toBeGreaterThan(1);
  });

  it('each rarity its own way: whirlpools for the rare one (no waves), whirlpools and waves for the legendary, dives only for the rare one, dashes two by two for the uncommon one', () => {
    const run = (kind: FishKind) => {
      let f = startLoop(kind, seeded(9));
      const rng = seeded(10);
      const bursts: number[] = [];
      let tells = 0;
      for (let ms = 0; ms < 120_000; ms += 16) {
        const before = f.fish.phase;
        f = stepLoop(f, kind, 16, null, rng);
        if (f.fish.phase === 'tell' && before !== 'tell') {
          tells++;
          bursts.push(f.counts.dashes);
        }
      }
      return { f, tells, bursts };
    };
    const legg = run('leggendario');
    expect(legg.f.counts.hazards).toBeGreaterThan(10);
    for (const k of ['comune', 'noncomune'] as FishKind[]) expect(run(k).f.counts.hazards, k).toBe(0);
    // 9/12, after playing it: the rare one only dived, nothing came at her
    expect(run('raro').f.counts.hazards).toBeGreaterThan(10);
    expect(LINE_LOOP.raro.hazards!.whirls).toBe(1);
    expect(run('raro').f.counts.dives).toBeGreaterThan(5);
    for (const k of ['comune', 'noncomune', 'leggendario'] as FishKind[]) expect(run(k).f.counts.dives, k).toBe(0);
    const non = run('noncomune');
    // between one tell and the next, exactly two dashes
    for (let i = 1; i < non.bursts.length; i++) expect(non.bursts[i]! - non.bursts[i - 1]!).toBe(2);
  });

  it('a rare fish that dives comes up elsewhere', () => {
    let f = startLoop('raro', seeded(11));
    const rng = seeded(12);
    let wentUnder: Point | null = null;
    let checked = 0;
    for (let ms = 0; ms < 120_000; ms += 16) {
      const before = f.fish;
      f = stepLoop(f, 'raro', 16, null, rng);
      if (f.fish.phase === 'under' && before.phase !== 'under') wentUnder = before;
      if (before.phase === 'under' && f.fish.phase === 'swim' && wentUnder) {
        expect(Math.hypot(f.fish.x - wentUnder.x, f.fish.y - wentUnder.y)).toBeGreaterThanOrEqual(RESURFACE_AWAY - 2);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(3);
  });

  it('the fish stays in the water field, whatever it does (raging too)', () => {
    for (const kind of KINDS) {
      let f = { ...startLoop(kind, seeded(7)), raging: true };
      const rng = seeded(8);
      for (let ms = 0; ms < 60000; ms += 33) {
        f = stepLoop(f, kind, 33, null, rng);
        expect(f.fish.x).toBeGreaterThanOrEqual(FIELD.left);
        expect(f.fish.x).toBeLessThanOrEqual(FIELD.right);
        expect(f.fish.y).toBeGreaterThanOrEqual(FIELD.top);
        expect(f.fish.y).toBeLessThanOrEqual(FIELD.bottom);
      }
    }
  });
});

// ---- simulated players (9/12: frantic, but only for who looks) ----------------------------------

type Player = (f: LoopFight, ms: number) => Point | null;
const STEP_MS = 16;
const LIMIT_MS = 180_000;

function play(kind: FishKind, player: Player, seed: number, extra = false): { f: LoopFight; ms: number } {
  const rng = seeded(seed);
  let f = startLoop(kind, rng, extra);
  let ms = 0;
  for (; ms < LIMIT_MS && !f.outcome; ms += STEP_MS) f = stepLoop(f, kind, STEP_MS, player(f, ms), rng);
  return { f, ms };
}

interface Rate {
  win: number;
  /** median seconds of the fights won */
  secs: number;
  /** the quickest fight won, s */
  fastest: number;
}

function rate(kind: FishKind, make: (seed: number) => Player, n = 100): Rate {
  const won: number[] = [];
  for (let s = 1; s <= n; s++) {
    const { f, ms } = play(kind, make(s), s * 977);
    if (f.outcome === 'landed') won.push(ms / 1000);
  }
  won.sort((a, b) => a - b);
  return { win: won.length / n, secs: won[Math.floor(won.length / 2)] ?? Infinity, fastest: won[0] ?? Infinity };
}

/**
 * What a player who looks keeps away from: a fish about to dash, dashing or under; a whirlpool
 * near it; a wave that will be on it within the next 0.8 s and has not passed it yet.
 */
function danger(f: LoopFight, reach: number): boolean {
  const fish = f.fish;
  if (fish.phase !== 'swim') return true;
  return f.hazards.some((h) => {
    if (h.kind === 'whirl') return Math.hypot(h.x - fish.x, h.y - fish.y) < h.r + reach + 8;
    const speed = Math.hypot(h.vx, h.vy);
    const ahead = h.vx !== 0 ? (fish.x - h.x) * Math.sign(h.vx) : (fish.y - h.y) * Math.sign(h.vy);
    return ahead > -(reach + 10) && h.warn / 1000 + Math.max(0, ahead - reach - 25) / speed < 0.8;
  });
}

/**
 * Rings that follow the fish. `lag`: ms she sees a change late (null: never minds the fish's
 * attacks or the hazards); `period`: ms a ring; `radius`: px.
 */
function ringer(seed: number, lag: [number, number] | null, period: [number, number], radius: [number, number]): Player {
  const rng = seeded(seed + 11);
  let seen = false;
  let pending: { value: boolean; at: number } | null = null;
  let angle = 0;
  let r = radius[0];
  let p = period[0];
  return (f, ms) => {
    if (lag) {
      const now = danger(f, r);
      if (now !== seen && (!pending || pending.value !== now)) pending = { value: now, at: ms + lag[0] + rng() * (lag[1] - lag[0]) };
      if (pending && ms >= pending.at) {
        seen = pending.value;
        pending = null;
        angle = rng() * Math.PI * 2;
        r = radius[0] + rng() * (radius[1] - radius[0]);
        p = period[0] + rng() * (period[1] - period[0]);
      }
      if (seen) return null;
    }
    angle += (Math.PI * 2 * STEP_MS) / p;
    const w = r + (rng() - 0.5) * 4;
    return { x: f.fish.x + Math.cos(angle) * w, y: f.fish.y + Math.sin(angle) * w };
  };
}

/** ATTENTA: sees every change 150-400 ms late, rings of 24-32 px in 0.65-0.85 s that follow the fish */
const attentive = (seed: number) => ringer(seed, [150, 400], [650, 850], [24, 32]);
/** VELOCE: no lag at all, quick rings: the fastest a hand can be */
const fast = (seed: number) => ringer(seed, [0, 0], [450, 450], [28, 28]);
/** loops like ATTENTA but never minds dashes, dives or hazards */
const heedless = (seed: number) => ringer(seed, null, [650, 850], [24, 32]);

/** SCARABOCCHI A CASO: the finger down, wandering anywhere fast, turning at random. */
function scribble(seed: number): Player {
  const rng = seeded(seed + 23);
  let p = { x: 136, y: 95 };
  let heading = rng() * Math.PI * 2;
  return () => {
    heading += (rng() - 0.5) * 1.2;
    p = { x: Math.max(0, Math.min(272, p.x + Math.cos(heading) * 3.5)), y: Math.max(0, Math.min(176, p.y + Math.sin(heading) * 3.5)) };
    if (p.x <= 0 || p.x >= 272 || p.y <= 0 || p.y >= 176) heading += Math.PI;
    return p;
  };
}

/** FERMA: never touches the screen. */
const idle: Player = () => null;

describe('Giro di lenza v2: simulated players', () => {
  // the targets of 9/12: wins and lengths for a player who looks
  const TARGET: Record<FishKind, { win: number; secs: [number, number] }> = {
    comune: { win: 0.97, secs: [8, 12] },
    noncomune: { win: 0.9, secs: [12, 20] },
    raro: { win: 0.85, secs: [18, 28] },
    leggendario: { win: 0.75, secs: [30, 45] },
  };
  for (const kind of KINDS) {
    it(`ATTENTA lands a ${kind} as planned`, () => {
      const r = rate(kind, attentive);
      expect(r.win, kind).toBeGreaterThanOrEqual(TARGET[kind].win);
      expect(r.secs, kind).toBeGreaterThanOrEqual(TARGET[kind].secs[0]);
      expect(r.secs, kind).toBeLessThanOrEqual(TARGET[kind].secs[1]);
    });
  }
  it('the symptom of 9/12: even the quickest hand needs ~6 s for a common fish', () => {
    expect(rate('comune', fast, 60).fastest).toBeGreaterThanOrEqual(5.5);
  });
  it('looping without minding the attacks loses clearly on the rare and the legendary', () => {
    expect(rate('raro', heedless).win).toBeLessThanOrEqual(0.5);
    expect(rate('leggendario', heedless).win).toBeLessThanOrEqual(0.4);
  });
  it('SCARABOCCHI A CASO never wins', () => {
    for (const kind of KINDS) expect(rate(kind, scribble, 40).win, kind).toBe(0);
  });
  it('FERMA: nothing happens, no heart lost, no timer', () => {
    for (const kind of KINDS) {
      const { f } = play(kind, idle, 3);
      expect(f.outcome).toBeNull();
      expect(f.hearts).toBe(HEARTS);
      expect(f.bar).toBe(0);
    }
  });
});

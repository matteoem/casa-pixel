import { describe, expect, it } from 'vitest';
import { seeded, startLoop, type Hazard, type LoopFight } from './lineLoop';
import { keepHooked, tutorialBeat } from './lineTutorial';

const fight = (): LoopFight => startLoop('raro', seeded(1));
const whirl: Hazard = { kind: 'whirl', x: 100, y: 80, vx: 0, vy: 0, r: 14, warn: 900, live: 1500 };

describe('the first deep cast teaches Giro di lenza', () => {
  it('starts with the fish, once', () => {
    expect(tutorialBeat(null, fight(), [])).toBe('start');
    expect(tutorialBeat(null, fight(), ['start'])).toBeNull();
  });

  it('stops at the first loop, the first tell, the first whirlpool still in amber, the first dive', () => {
    const f = fight();
    const looped = { ...f, counts: { ...f.counts, loops: 1 } };
    expect(tutorialBeat(f, looped, ['start'])).toBe('loop');
    const tell = { ...f, fish: { ...f.fish, phase: 'tell' as const } };
    expect(tutorialBeat(f, tell, ['start'])).toBe('tell');
    expect(tutorialBeat(f, { ...f, hazards: [whirl] }, ['start'])).toBe('whirl');
    expect(tutorialBeat(f, { ...f, fish: { ...f.fish, phase: 'bubbles' as const } }, ['start'])).toBe('dive');
  });

  it('each beat only once, and only when it just happened', () => {
    const f = fight();
    const tell = { ...f, fish: { ...f.fish, phase: 'tell' as const } };
    expect(tutorialBeat(f, tell, ['start', 'tell'])).toBeNull();
    // still in its tell: nothing new happened
    expect(tutorialBeat(tell, tell, ['start'])).toBeNull();
    // the same whirlpool, one step later
    expect(tutorialBeat({ ...f, hazards: [whirl] }, { ...f, hazards: [{ ...whirl, warn: 880 }] }, ['start'])).toBeNull();
    // a whirlpool already biting is no warning to explain
    expect(tutorialBeat(f, { ...f, hazards: [{ ...whirl, warn: 0 }] }, ['start'])).toBeNull();
  });

  it('nothing before the start has been explained', () => {
    const f = fight();
    expect(tutorialBeat(f, { ...f, counts: { ...f.counts, loops: 1 } }, [])).toBe('start');
  });

  it('the last heart is never lost: the fish does not escape', () => {
    const escaped: LoopFight = { ...fight(), hearts: 0, outcome: 'escaped' };
    expect(keepHooked(escaped)).toMatchObject({ hearts: 1, outcome: null });
    const landed: LoopFight = { ...fight(), outcome: 'landed' };
    expect(keepHooked(landed)).toBe(landed);
    const going = fight();
    expect(keepHooked(going)).toBe(going);
  });
});

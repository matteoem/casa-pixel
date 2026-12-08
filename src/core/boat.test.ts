import { describe, expect, it } from 'vitest';
import { BOAT_STAGES, STUCK_DAYS, boatSprite, boatThought, hasIdea, lookAtBoat, partAt, repairBoat, seeCanal, takePart, type BoatPart } from './boat';
import { migrate } from './saves';
import { newState, type GameState } from './state';

const day = (d: number, h = 12) => new Date(2026, 11, d, h);
const boat = (b: Partial<GameState['boat']>, coins = 0): GameState => {
  const s = newState();
  return { ...s, coins, boat: { ...s.boat, ...b } };
};
/** she has seen the boat and the canal: the idea is there */
const idea = (b: Partial<GameState['boat']> = {}, coins = 0) => boat({ seen: true, canal: true, since: '2026-12-08', ...b }, coins);

describe('the boat at the pier: three repairs, each with the parts she finds', () => {
  it('three stages, each dearer than the one before, each asking for its parts', () => {
    expect(BOAT_STAGES.map((s) => s.parts)).toEqual([['planks', 'wax'], ['motor'], ['hook']]);
    for (let i = 1; i < BOAT_STAGES.length; i++) expect(BOAT_STAGES[i]!.coins).toBeGreaterThan(BOAT_STAGES[i - 1]!.coins);
  });

  it('the idea comes with the boat and the canal, in either order, once', () => {
    const boatFirst = lookAtBoat(newState(), day(8));
    expect(boatFirst.idea).toBe(false);
    expect(boatFirst.state.boat.seen).toBe(true);
    expect(hasIdea(boatFirst.state)).toBe(false);
    const then = seeCanal(boatFirst.state, day(9), 'reeds');
    expect(then.idea).toBe(true);
    expect(then.state.boat).toMatchObject({ canal: true, since: '2026-12-09' });

    const canalFirst = seeCanal(newState(), day(8), 'reeds');
    expect(canalFirst.idea).toBe(false);
    expect(lookAtBoat(canalFirst.state, day(8)).idea).toBe(true);
    // already there: nothing new, the same state
    const done = lookAtBoat(canalFirst.state, day(8)).state;
    expect(lookAtBoat(done, day(9)).idea).toBe(false);
    expect(lookAtBoat(done, day(9)).state).toBe(done);
  });

  it('the bridge the first time: it counts as the canal, and says so only once', () => {
    const first = seeCanal(newState(), day(8), 'bridge');
    expect(first.bridgeFirst).toBe(true);
    expect(first.state.boat).toMatchObject({ canal: true, bridge: true });
    const again = seeCanal(first.state, day(9), 'bridge');
    expect(again.bridgeFirst).toBe(false);
    expect(again.state).toBe(first.state);
    // the reeds do not use up the bridge's line
    expect(seeCanal(seeCanal(newState(), day(8), 'reeds').state, day(8), 'bridge').bridgeFirst).toBe(true);
  });

  it('the planks float at the canal mouth from the start, even before the idea, until she has them', () => {
    expect(partAt(newState(), 'mouth')).toBe('planks');
    const got = takePart(newState(), 'planks', day(8));
    expect(got.boat.parts).toEqual(['planks']);
    expect(partAt(got, 'mouth')).toBeNull();
  });

  it('the wax at the hive only with the idea, and only while the hull needs it', () => {
    expect(partAt(boat({ seen: true }), 'hive')).toBeNull();
    expect(partAt(idea(), 'hive')).toBe('wax');
    expect(partAt(idea({ parts: ['wax'] }), 'hive')).toBeNull();
    expect(partAt(idea({ stage: 1 }), 'hive')).toBeNull();
  });

  it('the motor at the mouth after the hull, the hook in the bucket as soon as the cabin is on (the ghost can tell of it the same day)', () => {
    expect(partAt(idea({ stage: 1, lastDay: '2026-12-08' }), 'mouth')).toBe('motor');
    expect(partAt(idea({ stage: 1, parts: ['motor'] }), 'mouth')).toBeNull();
    expect(partAt(idea({ stage: 2, lastDay: '2026-12-08' }), 'bucket')).toBe('hook');
    expect(partAt(idea({ stage: 2, lastDay: '2026-12-08' }), 'bucket')).toBe('hook');
    expect(partAt(idea({ stage: 2, lastDay: '2026-12-08', parts: ['hook'] }), 'bucket')).toBeNull();
    expect(partAt(idea({ stage: 3 }), 'mouth')).toBeNull();
    expect(partAt(idea({ stage: 3 }), 'bucket')).toBeNull();
  });

  it('a part taken twice is kept once; taking it marks the day of progress', () => {
    const s = takePart(takePart(idea(), 'wax', day(9)), 'wax', day(10));
    expect(s.boat.parts).toEqual(['wax']);
    expect(s.boat.since).toBe('2026-12-10');
  });

  it('what she thinks at the boat: only looking, before the canal', () => {
    expect(boatThought(boat({ seen: true }), day(8))).toEqual({ kind: 'looking' });
  });

  it('what is missing, vague at first, clearer after two days without progress', () => {
    expect(boatThought(idea(), day(8))).toEqual({ kind: 'missing', stage: 1, missing: ['planks', 'wax'], clear: false });
    expect(boatThought(idea({ parts: ['planks'] }), day(9))).toEqual({ kind: 'missing', stage: 1, missing: ['wax'], clear: false });
    expect(boatThought(idea(), day(8 + STUCK_DAYS))).toMatchObject({ kind: 'missing', clear: true });
  });

  it('with the parts: ready, with the price and the coins she still lacks', () => {
    const parts: BoatPart[] = ['planks', 'wax'];
    expect(boatThought(idea({ parts }, 100), day(8))).toEqual({ kind: 'ready', stage: 1, coins: BOAT_STAGES[0]!.coins, missingCoins: 0 });
    expect(boatThought(idea({ parts }, 10), day(8))).toMatchObject({ kind: 'ready', missingCoins: BOAT_STAGES[0]!.coins - 10 });
  });

  it('a repair done today: tomorrow; after the third: the trawler', () => {
    expect(boatThought(idea({ stage: 1, lastDay: '2026-12-08' }), day(8))).toEqual({ kind: 'tomorrow', stage: 1 });
    expect(boatThought(idea({ stage: 3, lastDay: '2026-12-08' }), day(8))).toEqual({ kind: 'trawler' });
  });

  it('repaired: the coins paid, its parts used, one stage more, the day marked', () => {
    const r = repairBoat(idea({ parts: ['planks', 'wax'] }, 100), day(9))!;
    expect(r.coins).toBe(100 - BOAT_STAGES[0]!.coins);
    expect(r.boat).toMatchObject({ stage: 1, lastDay: '2026-12-09', since: '2026-12-09', parts: [] });
  });

  it('nothing without all the parts or the coins', () => {
    expect(repairBoat(idea({ parts: ['planks'] }, 999), day(8))).toBeNull();
    expect(repairBoat(idea({ parts: ['planks', 'wax'] }, BOAT_STAGES[0]!.coins - 1), day(8))).toBeNull();
  });

  it('at most one stage a real day', () => {
    const once = repairBoat(idea({ parts: ['planks', 'wax'] }, 999), day(8))!;
    const withMotor = takePart(once, 'motor', day(8));
    expect(repairBoat(withMotor, day(8))).toBeNull();
    expect(repairBoat(withMotor, day(9))!.boat.stage).toBe(2);
  });

  it('after the third stage, nothing more to repair', () => {
    expect(repairBoat(idea({ stage: 3, parts: ['hook'] }, 999), day(9))).toBeNull();
  });

  it('its drawing for each stage, the first one until a stage has its own', () => {
    const all = () => true;
    expect([0, 1, 2, 3].map((n) => boatSprite(n, all))).toEqual(['gen:lakeBoat', 'gen:boatStage1', 'gen:boatStage2', 'gen:boatTrawler']);
    expect(boatSprite(2, (name) => name === 'lakeBoat')).toBe('gen:lakeBoat');
  });

  it('older saves open with the boat untouched, and the new fields empty', () => {
    const { boat: _b, ...old } = newState();
    expect(migrate(old).boat).toEqual({ stage: 0, lastDay: null, seen: false, parts: [], canal: false, bridge: false, since: null });
    const before = { ...newState(), boat: { stage: 2, lastDay: '2026-12-07', seen: true } };
    const m = migrate(before as unknown as Record<string, unknown>);
    expect(m.boat).toMatchObject({ stage: 2, lastDay: '2026-12-07', seen: true, parts: [] });
    // a boat already repaired before the canal counted: the idea is there
    expect(hasIdea(m)).toBe(true);
  });
});

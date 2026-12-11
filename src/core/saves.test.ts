import { describe, expect, it } from 'vitest';
import { newState, type GameState } from './state';
import {
  activeSlot,
  copiesOf,
  deleteSlot,
  loadSlot,
  memoryStore,
  migrate,
  restoreCopy,
  saveSlot,
  SAVE_VERSION,
  setActiveSlot,
  slotSummaries,
  takeOverLegacy,
} from './saves';

const day = (d: number) => new Date(2026, 11, d, 20);
const played = (xp: number): GameState => ({ ...newState(), xp, coins: xp, playerName: 'Lei' });

describe('versions', () => {
  it('an old save (version 1, missing new fields) is brought up to date with nothing lost', () => {
    const old = { version: 1, xp: 120, coins: 40, schede: [{ day: '2026-11-29', errors: 2, at: 'x' }], calendar: { day: 3, phase: 'sera' } };
    const s = migrate(old);
    expect(s.version).toBe(SAVE_VERSION);
    expect([s.xp, s.coins, s.schede.length]).toEqual([120, 40, 1]);
    // fields that did not exist then get their starting value, also inside nested objects
    expect(s.parcels).toEqual([]);
    expect(s.calendar.day).toBe(3);
    expect(s.calendar.realDay).toBe(newState().calendar.realDay);
  });

  it('something that is not a save at all is refused, not turned into an empty game', () => {
    expect(() => migrate('ciao')).toThrow();
    expect(() => migrate(null)).toThrow();
    expect(() => migrate({ version: 99 })).toThrow(); // from a future version: never downgrade it
  });
});

describe('slots', () => {
  it('three independent slots; the active one is remembered', () => {
    const kv = memoryStore();
    saveSlot(kv, 1, played(10), day(1));
    saveSlot(kv, 2, played(99), day(1));
    expect(loadSlot(kv, 1).state.xp).toBe(10);
    expect(loadSlot(kv, 2).state.xp).toBe(99);
    expect(loadSlot(kv, 3).source).toBe('new');
    expect(activeSlot(kv)).toBe(1);
    setActiveSlot(kv, 2);
    expect(activeSlot(kv)).toBe(2);
    const sum = slotSummaries(kv);
    expect(sum.map((x) => x.empty)).toEqual([false, false, true]);
    expect(sum[1]).toMatchObject({ slot: 2, name: 'Lei', xp: 99 });
  });

  it('the save from before slots becomes slot 1, and the old copy is kept', () => {
    const kv = memoryStore();
    kv.set('casa:save', JSON.stringify(played(77)));
    takeOverLegacy(kv);
    expect(loadSlot(kv, 1).state.xp).toBe(77);
    expect(kv.get('casa:save:prima-degli-slot')).not.toBeNull();
    // done once: a second run changes nothing
    saveSlot(kv, 1, played(80), day(2));
    takeOverLegacy(kv);
    expect(loadSlot(kv, 1).state.xp).toBe(80);
  });

  it('deleting a slot removes it and its copies', () => {
    const kv = memoryStore();
    saveSlot(kv, 2, played(5), day(1));
    deleteSlot(kv, 2);
    expect(loadSlot(kv, 2).source).toBe('new');
    expect(copiesOf(kv, 2)).toEqual([]);
  });
});

describe('never lost', () => {
  it('an unreadable save is put aside (never overwritten) and the last good copy comes back', () => {
    const kv = memoryStore();
    saveSlot(kv, 1, played(30), day(1));
    saveSlot(kv, 1, played(50), day(2));
    kv.set('casa:slot:1', '{broken');
    const r = loadSlot(kv, 1);
    expect(r.source).toBe('copy');
    expect(r.state.xp).toBe(50);
    expect(r.problem).toBeTruthy();
    const aside = kv.keys().filter((k) => k.startsWith('casa:messo-da-parte:1:'));
    expect(aside.length).toBe(1);
    expect(kv.get(aside[0] as string)).toBe('{broken');
  });

  it('nothing readable at all: a new game, but the broken data is still kept aside', () => {
    const kv = memoryStore();
    kv.set('casa:slot:1', 'garbage');
    const r = loadSlot(kv, 1);
    expect(r.source).toBe('new');
    expect(kv.keys().some((k) => k.startsWith('casa:messo-da-parte:1:'))).toBe(true);
  });

  it('one copy per day, the last 7 days; a copy can be restored into a slot', () => {
    const kv = memoryStore();
    for (let d = 1; d <= 10; d++) {
      saveSlot(kv, 1, played(d), day(d));
      saveSlot(kv, 1, played(d * 10), day(d)); // the day's last state is the day's copy
    }
    const copies = copiesOf(kv, 1);
    expect(copies).toHaveLength(7);
    expect(copies[0]).toMatchObject({ date: '2026-12-10', xp: 100 });
    expect(copies.at(-1)).toMatchObject({ date: '2026-12-04', xp: 40 });
    restoreCopy(kv, copies.at(-1)?.key as string, 3, day(10));
    expect(loadSlot(kv, 3).state.xp).toBe(40);
  });
});

describe('version 3: the furniture was redrawn on the grid', () => {
  it('the house starts again from the default arrangement; pieces she bought go to the backpack', () => {
    const v2 = {
      ...newState(),
      version: 2,
      home: {
        placed: [
          { uid: 'salone:diningTable', sprite: 'gen:diningTable', room: 'salone', x: 8, y: 5 },
          { uid: 'gen:monstera#1', sprite: 'gen:monstera', room: 'salone', x: 3, y: 4, tint: 'blu' },
        ],
        backpack: [{ uid: 'gen:radio#1', sprite: 'gen:radio' }],
        known: ['salone'],
      },
    };
    const s = migrate(v2);
    expect(s.home?.placed).toEqual([]);
    expect(s.home?.known).toEqual([]);
    expect(s.home?.backpack).toEqual([{ uid: 'gen:radio#1', sprite: 'gen:radio' }, { uid: 'gen:monstera#1', sprite: 'gen:monstera', tint: 'blu' }]);
  });
});

describe('version 4: barer walls (two gold-framed paintings and the clock out of the starting house)', () => {
  it('if she still has them on the walls they go to the backpack (hers, she can hang them again); the rest stays', () => {
    const v3 = {
      ...newState(),
      version: 3,
      home: {
        placed: [
          { uid: 'salone:painting', sprite: 'gen:painting', room: 'salone', x: 7, y: 0 },
          { uid: 'salone:wallClock', sprite: 'gen:wallClock', room: 'salone', x: 4, y: 0 },
          { uid: 'corridoio:painting', sprite: 'gen:painting', room: 'corridoio', x: 7, y: 0 },
          { uid: 'salone:sconce', sprite: 'gen:sconce', room: 'salone', x: 2, y: 1 },
          { uid: 'gen:fairyLights#1', sprite: 'gen:fairyLights', room: 'salone', x: 7, y: 0 },
        ],
        backpack: [{ uid: 'gen:radio#1', sprite: 'gen:radio' }],
        known: ['salone', 'corridoio'],
      },
    };
    const s = migrate(v3);
    expect(s.home?.placed.map((p) => p.uid)).toEqual(['salone:sconce', 'gen:fairyLights#1']);
    expect(s.home?.backpack).toEqual([
      { uid: 'gen:radio#1', sprite: 'gen:radio' },
      { uid: 'salone:painting', sprite: 'gen:painting' },
      { uid: 'salone:wallClock', sprite: 'gen:wallClock' },
      { uid: 'corridoio:painting', sprite: 'gen:painting' },
    ]);
    expect(s.home?.known).toEqual(['salone', 'corridoio']);
  });

  it('a house never arranged (null) stays null: the new starting house simply has fewer things', () => {
    expect(migrate({ ...newState(), version: 3, home: null }).home).toBeNull();
  });
});

describe('version 5: the magic portions she put aside are taken away (decided with the developer on 10/12)', () => {
  it('the portions go to zero; the dust, the gift and everything else stay as they were', () => {
    const v4 = { ...newState(), version: 4, coins: 262, magic: { dust: 45, portions: 3, gifted: true } };
    const s = migrate(v4);
    expect(s.magic).toEqual({ dust: 45, portions: 0, gifted: true });
    expect(s.coins).toBe(262);
  });

  it('only once: a portion cooked after the update is hers', () => {
    expect(migrate({ ...newState(), version: 5, magic: { dust: 1, portions: 1, gifted: true } }).magic.portions).toBe(1);
  });
});

it('a new game is born at the current version', () => {
  expect(newState().version).toBe(SAVE_VERSION);
});

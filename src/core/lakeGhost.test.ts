import { describe, expect, it } from 'vitest';
import { GHOST_MOOD, GHOST_NAME, GHOST_STORY } from '../content/lakeGhost';
import { pieceIds } from './books';
import { ghostMet, ghostName, ghostVisit, nextLines, unlockedStory } from './lakeGhost';
import { newState, type GameState } from './state';

const fish = (s: GameState, ...ids: string[]): GameState => ({ ...s, bestiary: { ...s.bestiary, fish: { ...s.bestiary.fish, ...Object.fromEntries(ids.map((id) => [id, 1])) } } });
const bugs = (s: GameState, ...ids: string[]): GameState => ({ ...s, bestiary: { ...s.bestiary, insects: { ...s.bestiary.insects, ...Object.fromEntries(ids.map((id) => [id, 1])) } } });
const pieces = (s: GameState, ...ps: string[]): GameState => ({ ...s, books: { ...s.books, pieces: [...s.books.pieces, ...ps] } });
const heard = (s: GameState, ...ids: string[]): GameState => ({ ...s, ghost: { ...s.ghost, heard: [...s.ghost.heard, ...ids] } });
const at = (s: GameState, day: number, phase: GameState['calendar']['phase']): GameState => ({ ...s, calendar: { ...s.calendar, day, phase } });
const page = (book: string, n: number) => pieceIds(book as never).filter((p) => p.startsWith(`${book}:${n}:`));
const always = () => 0;
const never = () => 0.99;

describe('what unlocks his story (4/12)', () => {
  it('nothing before her first fish: he is not there yet', () => {
    expect(unlockedStory(newState())).toEqual([]);
    expect(nextLines(newState(), always)).toBeNull();
  });

  it('every milestone unlocks its group', () => {
    let s = fish(newState(), 'bookmarkMinnow');
    expect(unlockedStory(s)).toEqual(['S1']);
    s = pieces(s, 'india:0:0');
    expect(unlockedStory(s)).toEqual(['S1', 'S2']);
    s = pieces(s, ...page('india', 0));
    expect(unlockedStory(s)).toEqual(['S1', 'S2', 'S3', 'S4']);
    s = pieces(s, ...page('messico', 1), ...page('giappone', 2), ...page('praga', 3));
    expect(unlockedStory(s)).toEqual(['S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'S7']);
    s = bugs(s, 'basilButterfly');
    expect(unlockedStory(s)).toContain('S8');
    s = fish(s, 'parchmentSturgeon');
    expect(unlockedStory(s)).toContain('S9');
    s = pieces(s, ...pieceIds('india'));
    expect(unlockedStory(s)).toContain('S10');
    s = fish(s, 'readingAngler', 'grandChef', 'recipeLeviathan');
    expect(unlockedStory(s)).toEqual(expect.arrayContaining(['S11', 'S12', 'S13']));
    expect(unlockedStory(s)).not.toContain('S14');
    s = pieces(s, ...pieceIds('messico'), ...pieceIds('giappone'), ...pieceIds('praga'));
    expect(unlockedStory(s)).toContain('S15');
  });

  it('a rare insect counts for the first rare too', () => {
    expect(unlockedStory(bugs(fish(newState(), 'bookmarkMinnow'), 'morphoBlueberry'))).toContain('S9');
  });

  it('the night at the middle waits until she HEARD the signature and the cover, not only caught them', () => {
    const s = fish(newState(), 'grandChef', 'recipeLeviathan');
    expect(unlockedStory(s)).not.toContain('S14');
    expect(unlockedStory(heard(s, 'S12'))).not.toContain('S14');
    expect(unlockedStory(heard(s, 'S12', 'S13'))).toContain('S14');
  });
});

describe('his boat (8/12)', () => {
  const seen = (s: GameState): GameState => ({ ...s, boat: { ...s.boat, seen: true } });

  it('his lines about the boat wait until she has looked at it', () => {
    const s = fish(newState(), 'bookmarkMinnow');
    expect(unlockedStory(s)).not.toContain('B1');
    expect(unlockedStory(seen(s))).toEqual(['S1', 'B1']);
  });

  it('they come after the journey and the first book (S1-S10), before the night at the middle (S11-S15)', () => {
    const order = GHOST_STORY.map((g) => g.id);
    expect(order.indexOf('B1')).toBe(order.indexOf('S10') + 1);
    // her case: the boat seen with the early story still waiting: the early story first
    let s = seen(pieces(fish(newState(), 'bookmarkMinnow'), 'india:0:0'));
    expect(nextLines(s, always)?.id).toBe('S1');
    s = ghostMet(s, 'S1');
    expect(nextLines(s, always)?.id).toBe('S2');
    s = ghostMet(s, 'S2');
    expect(nextLines(s, always)?.id).toBe('B1');
  });

  it('the hook (B2): with the cabin on and the hook not found, before any other story still waiting', () => {
    const cabin = (s: GameState, parts: GameState['boat']['parts'] = []): GameState => ({ ...s, boat: { ...s.boat, seen: true, stage: 2, parts } });
    const s = fish(newState(), 'bookmarkMinnow');
    expect(unlockedStory(seen(s))).not.toContain('B2');
    expect(nextLines(cabin(s), always)?.id).toBe('B2');
    expect(unlockedStory(cabin(s, ['hook']))).not.toContain('B2');
    expect(unlockedStory({ ...cabin(s), boat: { ...cabin(s).boat, stage: 3 } })).not.toContain('B2');
    // once heard, the story goes on where it was
    expect(nextLines(ghostMet(cabin(s), 'B2'), always)?.id).toBe('S1');
  });

  it('the hook is hinted, never named where (the developer, 8/12)', () => {
    const b2 = GHOST_STORY.find((g) => g.id === 'B2')!.lines.join(' ').toLowerCase();
    expect(b2).toMatch(/gancio/);
    expect(b2).not.toMatch(/secchio/);
  });

  it('the farewell (S15) no longer promises the boat', () => {
    const s15 = GHOST_STORY.find((g) => g.id === 'S15')!.lines.join(' ').toLowerCase();
    expect(s15).not.toMatch(/barca|remo/);
  });
});

describe('what he says (one group a meeting, in order)', () => {
  it('with many milestones already done, the story comes one group at a time, in its order', () => {
    // her real case: 9 fish, a few pieces, a page: S1 first, then S2, then S3
    let s = pieces(fish(newState(), 'bookmarkMinnow', 'parchmentSturgeon'), ...page('india', 0));
    expect(nextLines(s, always)?.id).toBe('S1');
    s = ghostMet(s, 'S1');
    expect(nextLines(s, always)?.id).toBe('S2');
    s = ghostMet(s, 'S2');
    expect(nextLines(s, always)?.id).toBe('S3');
  });

  it('a group heard is never said again', () => {
    const s = ghostMet(fish(newState(), 'bookmarkMinnow'), 'S1');
    expect(nextLines(s, always)?.id).not.toBe('S1');
  });

  it('up to date: a mood group, never the same twice in a row', () => {
    let s = ghostMet(fish(newState(), 'bookmarkMinnow'), 'S1');
    const first = nextLines(s, always);
    expect(GHOST_MOOD.map((m) => m.id)).toContain(first?.id);
    s = ghostMet(s, first!.id);
    for (const r of [0, 0.2, 0.5, 0.99]) expect(nextLines(s, () => r)?.id).not.toBe(first!.id);
  });

  it('mood lines are not "heard" in the story: they never fill the queue', () => {
    const s = ghostMet(ghostMet(fish(newState(), 'bookmarkMinnow'), 'S1'), 'A3');
    expect(s.ghost.heard).toEqual(['S1']);
    expect(s.ghost.last).toBe('A3');
  });

  it('his name: unknown until the signature (S12) was heard', () => {
    const s = fish(newState(), 'grandChef');
    expect(ghostName(s)).toBe(GHOST_NAME.unknown);
    expect(ghostName(heard(s, 'S12'))).toBe(GHOST_NAME.known);
  });
});

describe('whether he is there when she comes to the lake', () => {
  const ready = (s: GameState) => at(fish(s, 'bookmarkMinnow'), 3, 'mattina');

  it('never before her first fish', () => {
    expect(ghostVisit(newState(), always).spot).toBeNull();
  });

  it('with story waiting, always', () => {
    expect(ghostVisit(ready(newState()), never).spot).not.toBeNull();
  });

  it('at most one meeting a part of the day: met this morning, gone until the afternoon', () => {
    let s = ready(newState());
    s = ghostMet(s, 'S1');
    s = pieces(s, 'india:0:0'); // S2 waiting
    expect(ghostVisit(s, always).spot).toBeNull();
    expect(ghostVisit(at(s, 3, 'pomeriggio'), always).spot).not.toBeNull();
  });

  it('up to date: about one visit in two, never three in a row without him', () => {
    let s = ghostMet(ready(newState()), 'S1');
    s = at(s, 4, 'mattina');
    const v1 = ghostVisit(s, never);
    expect(v1.spot).toBeNull();
    const v2 = ghostVisit(at(v1.state, 4, 'pomeriggio'), never);
    expect(v2.spot).toBeNull();
    const v3 = ghostVisit(at(v2.state, 4, 'sera'), never);
    expect(v3.spot).not.toBeNull();
    expect(ghostVisit(at(s, 4, 'sera'), always).spot).not.toBeNull();
  });

  it('left without talking to him: he is still there on the next visit of the same part of the day', () => {
    const s = ready(newState());
    const v = ghostVisit(s, always);
    expect(ghostVisit(v.state, never).spot).not.toBeNull();
  });

  it('each time a different spot from the last one', () => {
    let s = ready(newState());
    let last: number | null = null;
    for (let day = 3; day < 12; day++) {
      const v = ghostVisit(at(s, day, 'mattina'), () => 0.3);
      expect(v.spot).not.toBeNull();
      expect(v.spot).not.toBe(last);
      last = v.spot;
      s = ghostMet(v.state, 'S1');
      s = { ...s, ghost: { ...s.ghost, heard: [] } }; // keep the queue full
    }
  });
});

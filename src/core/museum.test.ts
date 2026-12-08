import { describe, expect, it } from 'vitest';
import { ALL_FISH } from '../content/fish';
import { ALL_INSECTS, INSECTS, TINY_INSECTS } from '../content/insects';
import { creaturePx, fishPx, HALLS } from '../content/museum';
import { newState, type GameState } from './state';
import { migrate } from './saves';
import { inaugurate, museumNews } from './museum';

describe('the halls', () => {
  it('every fish and every insect in exactly one hall of its wing', () => {
    const fish = HALLS.filter((h) => h.wing === 'fish').flatMap((h) => h.members);
    const bugs = HALLS.filter((h) => h.wing === 'insects').flatMap((h) => h.members);
    expect([...fish].sort()).toEqual(ALL_FISH.map((f) => f.id).sort());
    expect([...bugs].sort()).toEqual(ALL_INSECTS.map((i) => i.id).sort());
    expect(HALLS).toHaveLength(13);
    expect(new Set(HALLS.map((h) => h.id)).size).toBe(13);
    // the Minuscoli (8/12): a corner of their own
    expect(HALLS.find((h) => h.id === 'museoMinuscoli')!.members).toEqual(TINY_INSECTS.map((i) => i.id));
  });
  it('the compressed scale of the sheets: the minnow 24, the whale 104', () => {
    expect(fishPx(9)).toBe(24);
    expect(fishPx(30)).toBe(32);
    expect(fishPx(90)).toBe(52);
    expect(creaturePx('bookmarkMinnow')).toBe(24);
    expect(creaturePx('readingAngler')).toBe(52);
    expect(creaturePx('panettoneWhale')).toBe(104);
    expect(creaturePx(INSECTS[0]!.id)).toBe(INSECTS[0]!.px);
  });
});

const caught = (fish: Record<string, number>, insects: Record<string, number>): GameState => {
  const s = newState();
  return { ...s, bestiary: { ...s.bestiary, fish, insects } };
};

describe('what is new at the museum', () => {
  it('what she caught and the ants have not shown yet, fish and insects apart', () => {
    const s = caught({ loafFish: 2, sushiKoi: 1 }, { [INSECTS[0]!.id]: 1 });
    const n = museumNews(s);
    expect(n.fish.sort()).toEqual(['loafFish', 'sushiKoi']);
    expect(n.insects).toEqual([INSECTS[0]!.id]);
  });
  it('once inaugurated, nothing new until she catches another one', () => {
    const s = inaugurate(caught({ loafFish: 2 }, { [INSECTS[0]!.id]: 1 }));
    expect(museumNews(s)).toEqual({ fish: [], insects: [] });
    const more = { ...s, bestiary: { ...s.bestiary, fish: { ...s.bestiary.fish, sushiKoi: 1 } } };
    expect(museumNews(more)).toEqual({ fish: ['sushiKoi'], insects: [] });
    // the same one caught again is not news
    const again = { ...s, bestiary: { ...s.bestiary, fish: { loafFish: 3 } } };
    expect(museumNews(again)).toEqual({ fish: [], insects: [] });
  });
  it('older saves open with nothing shown yet', () => {
    const { museum: _m, ...old } = newState();
    expect(migrate(old).museum).toEqual({ shown: [] });
  });
});

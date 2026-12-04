import { describe, expect, it } from 'vitest';
import { drawCreature, LEGEND_PITY, pickSpecies, PREFER_NEW } from './draws';
import type { FishKind } from './books';

const sp = (id: string, kind: FishKind = 'comune') => ({ id, kind });
const seq = (...xs: number[]) => {
  let i = 0;
  return () => xs[Math.min(i++, xs.length - 1)]!;
};

describe('which species comes out (fish and insects, 4/12)', () => {
  it('within a rarity, one she never caught is PREFER_NEW times as likely as one she has', () => {
    const list = [sp('old'), sp('new')];
    const caught = (id: string) => id === 'old';
    // weights 1 and PREFER_NEW: the first 1/(1+PREFER_NEW) of the roll is the old one
    const edge = 1 / (1 + PREFER_NEW);
    expect(pickSpecies(list, caught, () => edge - 0.01).id).toBe('old');
    expect(pickSpecies(list, caught, () => edge + 0.01).id).toBe('new');
  });

  it('the rarity by the fish weights (60/25/12/3), then the species', () => {
    const pool = [sp('c', 'comune'), sp('n', 'noncomune'), sp('r', 'raro'), sp('l', 'leggendario')];
    const none = () => false;
    expect(drawCreature(pool, pool, none, 0, seq(0, 0)).item.id).toBe('c');
    expect(drawCreature(pool, pool, none, 0, seq(0.7, 0)).item.id).toBe('n');
    expect(drawCreature(pool, pool, none, 0, seq(0.9, 0)).item.id).toBe('r');
    expect(drawCreature(pool, pool, none, 0, seq(0.99, 0)).item.id).toBe('l');
  });

  it('a rarity with nobody in the pool (this part of the day) never comes out', () => {
    const pool = [sp('c', 'comune'), sp('r', 'raro')];
    for (const roll of [0, 0.3, 0.65, 0.8, 0.95, 0.999]) expect(['c', 'r']).toContain(drawCreature(pool, pool, () => false, 0, seq(roll, 0)).item.id);
  });

  it('every draw that is not legendary counts towards the guarantee; a legendary one resets it', () => {
    const pool = [sp('c', 'comune'), sp('l', 'leggendario')];
    expect(drawCreature(pool, pool, () => false, 7, seq(0, 0)).pity).toBe(8);
    expect(drawCreature(pool, pool, () => false, 7, seq(0.999, 0)).pity).toBe(0);
  });

  it(`after ${LEGEND_PITY} draws without a legendary, the next is a legendary she misses, from any part of the day`, () => {
    const pool = [sp('c', 'comune')];
    const all = [sp('c', 'comune'), sp('lHad', 'leggendario'), sp('lMiss', 'leggendario')];
    const caught = (id: string) => id === 'lHad';
    const d = drawCreature(pool, all, caught, LEGEND_PITY, seq(0, 0));
    expect(d.item.id).toBe('lMiss');
    expect(d.pity).toBe(0);
  });

  it('with every legendary caught there is nothing to guarantee: a normal draw', () => {
    const pool = [sp('c', 'comune')];
    const all = [sp('c', 'comune'), sp('l', 'leggendario')];
    expect(drawCreature(pool, all, (id) => id === 'l', LEGEND_PITY, seq(0, 0)).item.id).toBe('c');
  });
});

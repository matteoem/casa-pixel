import { describe, expect, it } from 'vitest';
import { FISH_SPECIES } from '../content/fish';
import { AQUARIUM, bestiaryView, drawCatch, drawSize, drawSpecies, recordCatch } from './bestiary';
import { LEGEND_PITY } from './draws';
import { FISH, type FishKind } from './books';
import { migrate } from './saves';
import { newState, type GameState } from './state';
import { checkUnlocks, isUnlocked } from './unlocks';

const seq = (...xs: number[]) => {
  let i = 0;
  return () => xs[i++ % xs.length] as number;
};

describe('fish species', () => {
  it('40 species: 16 common, 12 uncommon, 8 rare, 4 legendary, ids unique', () => {
    const count = (k: FishKind) => FISH_SPECIES.filter((s) => s.kind === k).length;
    expect([count('comune'), count('noncomune'), count('raro'), count('leggendario')]).toEqual([16, 12, 8, 4]);
    expect(new Set(FISH_SPECIES.map((s) => s.id)).size).toBe(FISH_SPECIES.length);
    for (const k of Object.keys(FISH)) expect(count(k as FishKind)).toBeGreaterThan(0);
  });

  it('every species has its drawing, and so do the aquarium and the app', () => {
    const files = Object.keys(import.meta.glob('../assets/sprites/*/*.png'));
    const art = (group: string, name: string) => files.includes(`../assets/sprites/${group}/${name}.png`);
    for (const f of FISH_SPECIES) expect(art('fish', f.id), f.id).toBe(true);
    expect(art('furniture', AQUARIUM.slice(4))).toBe(true);
    expect(art('ui', 'app-bestiario')).toBe(true);
  });

  it('the species is drawn among those of its rarity, any of them', () => {
    const rares = FISH_SPECIES.filter((s) => s.kind === 'raro').map((s) => s.id);
    expect(drawSpecies('raro', seq(0))).toBe(rares[0]);
    expect(drawSpecies('raro', seq(0.999))).toBe(rares[rares.length - 1]);
    const seen = new Set<string>();
    for (let i = 0; i < 200; i++) seen.add(drawSpecies('raro', Math.random));
    expect([...seen].sort()).toEqual([...rares].sort());
  });
});

describe('the Bestiario', () => {
  it('the first catch of a species is new, the next ones are counted', () => {
    const a = recordCatch(newState(), 'loafFish');
    expect(a.first).toBe(true);
    expect(a.state.bestiary.fish).toEqual({ loafFish: 1 });
    const b = recordCatch(a.state, 'loafFish');
    expect(b.first).toBe(false);
    expect(b.state.bestiary.fish).toEqual({ loafFish: 2 });
  });

  it('an unknown species (a save from a later version) is still counted, without breaking', () => {
    const r = recordCatch(newState(), 'notAFish');
    expect(r.state.bestiary.fish.notAFish).toBe(1);
    expect(r.complete).toBe(false);
  });

  it('the last missing species completes the collection: the aquarium, new, in the backpack (once)', () => {
    const all = Object.fromEntries(FISH_SPECIES.slice(1).map((s) => [s.id, 1]));
    const s: GameState = { ...newState(), bestiary: { fish: all, records: {}, firstDay: {}, insects: {} } };
    const r = recordCatch(s, FISH_SPECIES[0]!.id);
    expect(r.complete).toBe(true);
    const prize = (r.state.home?.backpack ?? []).filter((p) => p.sprite === AQUARIUM);
    expect(prize).toHaveLength(1);
    expect(r.state.newPieces).toContain(prize[0]!.uid);
    const again = recordCatch(r.state, FISH_SPECIES[0]!.id);
    expect(again.complete).toBe(false);
    expect((again.state.home?.backpack ?? []).filter((p) => p.sprite === AQUARIUM)).toHaveLength(1);
  });

  it('the view lists every species in order, with how many times she caught it', () => {
    const s = recordCatch(recordCatch(newState(), 'grandChef').state, 'grandChef').state;
    const v = bestiaryView(s);
    expect(v.map((x) => x.id)).toEqual(FISH_SPECIES.map((x) => x.id));
    expect(v.find((x) => x.id === 'grandChef')?.caught).toBe(2);
    expect(v.find((x) => x.id === 'loafFish')?.caught).toBe(0);
  });

  it('the app opens with the first fish caught', () => {
    expect(isUnlocked(checkUnlocks(newState()).state, 'bestiario')).toBe(false);
    const s = recordCatch(newState(), 'loafFish').state;
    expect(isUnlocked(checkUnlocks(s).state, 'bestiario')).toBe(true);
  });

  it('an older save gets an empty bestiary; one with fish keeps them', () => {
    const { bestiary: _b, ...old } = newState();
    expect(migrate(old).bestiary).toEqual({ fish: {}, records: {}, firstDay: {}, insects: {} });
    expect(migrate({ ...newState(), bestiary: { fish: { loafFish: 3 } } }).bestiary.fish).toEqual({ loafFish: 3 });
  });

  it('a save from before records and dates (fish caught, nothing else) opens: no record, no date, yet', () => {
    const s = migrate({ ...newState(), bestiary: { fish: { loafFish: 3 } } });
    expect(s.bestiary.records).toEqual({});
    const v = bestiaryView(s).find((x) => x.id === 'loafFish')!;
    expect(v.caught).toBe(3);
    expect(v.record).toBeNull();
    expect(v.firstDay).toBeNull();
  });
});

describe('size, record and first day', () => {
  it('every species has a hint for when it is still a silhouette, and a size range', () => {
    for (const f of FISH_SPECIES) {
      expect(f.hint.length, f.id).toBeGreaterThan(10);
      expect(f.hint, f.id).not.toContain(f.name);
      expect(f.size[0], f.id).toBeGreaterThan(0);
      expect(f.size[1], f.id).toBeGreaterThan(f.size[0]);
    }
    // the legends are the big ones
    const max = (k: FishKind) => Math.max(...FISH_SPECIES.filter((s) => s.kind === k).map((s) => s.size[1]));
    const min = (k: FishKind) => Math.min(...FISH_SPECIES.filter((s) => s.kind === k).map((s) => s.size[0]));
    expect(min('leggendario')).toBeGreaterThan(max('comune'));
  });

  it('a size is a whole number of cm inside the range of its species, both ends reachable', () => {
    const f = FISH_SPECIES.find((x) => x.id === 'loafFish')!;
    expect(drawSize('loafFish', seq(0))).toBe(f.size[0]);
    expect(drawSize('loafFish', seq(0.9999))).toBe(f.size[1]);
    for (let i = 0; i < 100; i++) {
      const n = drawSize('loafFish', Math.random);
      expect(Number.isInteger(n)).toBe(true);
      expect(n).toBeGreaterThanOrEqual(f.size[0]);
      expect(n).toBeLessThanOrEqual(f.size[1]);
    }
    // an unknown species (later version): a size anyway
    expect(drawSize('notAFish', seq(0.5))).toBeGreaterThan(0);
  });

  it('the first catch sets the record and the day; a bigger one beats the record, a smaller one does not', () => {
    const a = recordCatch(newState(), 'loafFish', { size: 20, day: '2026-12-01' });
    expect(a.record).toBe(true);
    expect(a.state.bestiary.records.loafFish).toBe(20);
    expect(a.state.bestiary.firstDay.loafFish).toBe('2026-12-01');
    const b = recordCatch(a.state, 'loafFish', { size: 15, day: '2026-12-02' });
    expect(b.record).toBe(false);
    expect(b.state.bestiary.records.loafFish).toBe(20);
    const c = recordCatch(b.state, 'loafFish', { size: 25, day: '2026-12-03' });
    expect(c.record).toBe(true);
    expect(c.state.bestiary.records.loafFish).toBe(25);
    // the first day stays the first
    expect(c.state.bestiary.firstDay.loafFish).toBe('2026-12-01');
  });

  it('a species caught before dates existed gets its date and record at the next catch', () => {
    const old = migrate({ ...newState(), bestiary: { fish: { loafFish: 3 } } });
    const r = recordCatch(old, 'loafFish', { size: 12, day: '2026-12-04' });
    expect(r.first).toBe(false);
    expect(r.record).toBe(true);
    expect(r.state.bestiary.firstDay.loafFish).toBeUndefined();
    expect(r.state.bestiary.records.loafFish).toBe(12);
  });

  it('the view numbers the species from 1 and carries record and first day', () => {
    const s = recordCatch(newState(), 'grandChef', { size: 210, day: '2026-12-02' }).state;
    const v = bestiaryView(s);
    expect(v[0]!.number).toBe(1);
    expect(v[v.length - 1]!.number).toBe(FISH_SPECIES.length);
    const g = v.find((x) => x.id === 'grandChef')!;
    expect(g.record).toBe(210);
    expect(g.firstDay).toBe('2026-12-02');
  });
});

describe('which fish bites (the rules of 4/12, core/draws.ts)', () => {
  it('the ones she never caught come out more, and every cast counts towards the guarantee', () => {
    const s = newState();
    const d = drawCatch(s, () => 0);
    expect(d.kind).toBe('comune');
    expect(FISH_SPECIES.find((f) => f.id === d.species)!.kind).toBe('comune');
    expect(d.state.pity.fish).toBe(1);
  });
  it(`after ${LEGEND_PITY} casts without a legendary, a legendary she misses bites`, () => {
    const had = FISH_SPECIES.find((f) => f.kind === 'leggendario')!.id;
    const s = { ...newState(), pity: { fish: LEGEND_PITY, insects: 0, deep: 0, tiny: 0 }, bestiary: { ...newState().bestiary, fish: { [had]: 1 } } };
    const d = drawCatch(s, () => 0);
    expect(d.kind).toBe('leggendario');
    expect(d.species).not.toBe(had);
    expect(d.state.pity.fish).toBe(0);
  });
});

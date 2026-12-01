import { describe, expect, it } from 'vitest';
import { FISH_SPECIES } from '../content/fish';
import { AQUARIUM, bestiaryView, drawSpecies, recordCatch } from './bestiary';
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
    const s: GameState = { ...newState(), bestiary: { fish: all } };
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
    expect(migrate(old).bestiary).toEqual({ fish: {} });
    expect(migrate({ ...newState(), bestiary: { fish: { loafFish: 3 } } }).bestiary.fish).toEqual({ loafFish: 3 });
  });
});

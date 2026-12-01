import { givePoster } from './shop';
import { describe, expect, it } from 'vitest';
import { FURNITURE } from '../art/furniture';
import { hasSprite } from '../art/sprites';
import { TINTABLE } from '../art/tints';
import { ROOMS } from '../world/rooms';
import { buyFurniture, buyTint, FURNITURE_SHOP, openParcel, ownedTints, seenNewPieces, TINT_PRICE } from './catalog';
import { homeOf, templateOf } from './home';
import { newState, type GameState } from './state';

// level and quizzes enough for everything (what the shop asks is tested in gating.test.ts)
const rich = () => ({ ...newState(), coins: 1000, xp: 5000, quizTotal: 1000 });

describe('furniture shop', () => {
  it('every piece for sale exists, has a price and a name', () => {
    expect(FURNITURE_SHOP.length).toBeGreaterThan(5);
    for (const e of FURNITURE_SHOP) {
      expect(e.sprite.startsWith('gen:') ? hasSprite('furniture', e.sprite.slice(4)) : e.sprite in FURNITURE, e.id).toBe(true);
      expect(e.price).toBeGreaterThan(0);
      expect(e.name.length).toBeGreaterThan(2);
    }
  });

  it('buying: the coins go, a parcel comes (not straight into the house)', () => {
    const lamp = FURNITURE_SHOP.find((e) => e.sprite === 'gen:floorLamp');
    if (!lamp) throw new Error('no lamp for sale');
    const r = buyFurniture(rich(), lamp.id);
    if (!r.ok) throw new Error(r.reason);
    expect(r.state.coins).toBe(1000 - lamp.price);
    expect(r.state.parcels).toHaveLength(1);
    expect(r.state.parcels[0]?.sprite).toBe('gen:floorLamp');
    expect(homeOf(r.state.home, ROOMS).backpack).toEqual([]);
  });

  it('not enough coins: nothing happens', () => {
    const r = buyFurniture({ ...newState(), coins: 0 }, FURNITURE_SHOP[0]?.id ?? '');
    expect(r.ok).toBe(false);
  });

  it('opening the parcel puts the piece in the backpack, with its own behaviour', () => {
    const plant = FURNITURE_SHOP.find((e) => e.sprite === 'gen:snakePlant');
    if (!plant) throw new Error('no plant for sale');
    let s = rich();
    for (let i = 0; i < 2; i++) {
      const r = buyFurniture(s, plant.id);
      if (!r.ok) throw new Error(r.reason);
      s = r.state;
    }
    const first = openParcel(s);
    expect(first?.item.sprite).toBe('gen:snakePlant');
    const second = openParcel(first?.state ?? s);
    const bag = homeOf(second?.state.home ?? null, ROOMS).backpack;
    expect(bag).toHaveLength(2);
    expect(new Set(bag.map((b) => b.uid)).size).toBe(2); // two different plants
    expect(templateOf(bag[0] as (typeof bag)[number], ROOMS).interact).toBe('pianta');
    expect(second?.state.parcels).toEqual([]);
    expect(openParcel(second?.state ?? s)).toBeNull();
  });
});

describe('fabric colours for sale', () => {
  it('a colour is bought once per kind of piece, and its own colour is always there', () => {
    expect(ownedTints(newState(), 'gen:sofa')).toEqual([TINTABLE['gen:sofa']]);
    const r = buyTint(rich(), 'gen:sofa', 'vino');
    if (!r.ok) throw new Error(r.reason);
    expect(r.state.coins).toBe(1000 - TINT_PRICE);
    expect(ownedTints(r.state, 'gen:sofa')).toEqual(['verde', 'vino']);
    expect(ownedTints(r.state, 'gen:sofa@side')).toEqual(['verde', 'vino']); // every view
    expect(buyTint(r.state, 'gen:sofa', 'vino').ok).toBe(false); // already hers
    expect(buyTint(rich(), 'fridge', 'blu').ok).toBe(false); // not a fabric
  });
});

describe('chairs share their colours', () => {
  it('a colour bought for a chair works for every chair', () => {
    const r = buyTint(rich(), 'gen:diningChair', 'blu');
    if (!r.ok) throw new Error(r.reason);
    expect(ownedTints(r.state, 'gen:diningChair@side')).toContain('blu');
    expect(buyTint(r.state, 'gen:diningChair@back', 'blu').ok).toBe(false);
  });
});

describe('new pieces in the backpack (the dot on Arreda)', () => {
  const parcel = (sprite: string, n = 1) => ({ uid: `${sprite}#p${n}`, sprite }) as never;
  it('every piece that arrives is new until she opens Arreda, even a second one of the same kind', () => {
    let s: GameState = { ...newState(), parcels: [parcel('gen:crystalSmall', 1), parcel('gen:crystalSmall', 2)] };
    const a = openParcel(s);
    if (!a) throw new Error('should open');
    expect(a.state.newPieces).toEqual(['gen:crystalSmall#p1']);
    const b = openParcel(a.state);
    expect(b?.state.newPieces).toEqual(['gen:crystalSmall#p1', 'gen:crystalSmall#p2']);
    s = seenNewPieces(b?.state ?? s);
    expect(s.newPieces).toEqual([]);
  });

  it('a kind already in the house (the default furniture) is new too, when one more arrives', () => {
    const bed = homeOf(null, ROOMS).placed[0];
    if (!bed) throw new Error('no furniture');
    const r = openParcel({ ...newState(), parcels: [parcel(bed.sprite)] });
    expect(r?.state.newPieces).toEqual([`${bed.sprite}#p1`]);
  });

  it('a present (a framed photo, his poster) is new in the backpack too', () => {
    const r = givePoster(newState(), 'foto');
    expect(r.state.newPieces).toEqual(['poster:foto']);
  });
});

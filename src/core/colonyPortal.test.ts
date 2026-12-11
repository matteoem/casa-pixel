import { describe, expect, it } from 'vitest';
import { ROOMS } from '../world/rooms';
import type { RoomDef } from '../world/types';
import { buyColonyPortal, COLONY_PORTAL, portalForSale, portalTrip, PORTAL_TRIP_DUST } from './colonyPortal';
import { canArrange, homeOf, placementProblem } from './home';
import { newState, type GameState } from './state';

const s0 = (stage: number, coins = 1000, dust = 5): GameState => ({ ...newState(), coins, magic: { dust, portions: 0, gifted: true }, colony: { ...newState().colony, stage } });

const rich = (s: GameState): GameState => ({ ...s, colony: { ...s.colony, mats: { seed: 3, twig: 3, resin: 3, dew: 3 } } });

describe('the portal for the colony (decided 10/12)', () => {
  it('sold by the queen from stage 5 (moved there 11/12): 400 coins and 8 materials, once only, into the backpack', () => {
    expect(COLONY_PORTAL.price).toBe(400);
    expect(COLONY_PORTAL.mats).toEqual({ seed: 2, twig: 2, resin: 2, dew: 2 });
    expect(portalForSale(s0(4))).toBe(false);
    expect(portalForSale(s0(5))).toBe(true);
    const r = buyColonyPortal(rich(s0(5)))!;
    expect(r.coins).toBe(600);
    expect(r.colony.mats).toEqual({ seed: 1, twig: 1, resin: 1, dew: 1 });
    expect(homeOf(r.home, ROOMS).backpack.map((p) => p.sprite)).toEqual([COLONY_PORTAL.sprite]);
    expect(r.parcels).toEqual([]);
    expect(portalForSale(r)).toBe(false);
    expect(buyColonyPortal(r)).toBeNull();
  });

  it('refused without the coins, a material, or before the queen is back', () => {
    expect(buyColonyPortal(rich(s0(5, 399)))).toBeNull();
    expect(buyColonyPortal(s0(5))).toBeNull();
    expect(buyColonyPortal({ ...rich(s0(5)), colony: { ...rich(s0(5)).colony, mats: { seed: 3, twig: 3, resin: 3, dew: 1 } } })).toBeNull();
    expect(buyColonyPortal(rich(s0(4)))).toBeNull();
  });

  it(`every trip costs ${PORTAL_TRIP_DUST} pinch; the first one raises its twin on the Island`, () => {
    expect(PORTAL_TRIP_DUST).toBe(1);
    const r = portalTrip(s0(1, 0, 2))!;
    expect(r.state.magic.dust).toBe(1);
    expect(r.firstTime).toBe(true);
    expect(r.state.colony.twin).toBe(true);
    const again = portalTrip(r.state)!;
    expect(again.firstTime).toBe(false);
    expect(portalTrip(again.state)).toBeNull();
  });
});

describe('Arreda only where it makes sense (found on 10/12: a cactus could be put on the lake path)', () => {
  it('the house, the garden and the queen\'s guest room; not the lake, the museum, the Island', () => {
    for (const r of ['salone', 'cucina', 'camera', 'corridoio', 'bagno', 'cortile', 'coloniaOspiti'] as const) expect(canArrange(r)).toBe(true);
    for (const r of ['lago', 'abissi', 'isola', 'prato', 'museo', 'grotta', 'alaOro', 'coloniaRegina'] as const) expect(canArrange(r)).toBe(false);
  });

  it('a piece put down elsewhere is refused', () => {
    const home = homeOf(null, ROOMS);
    const cactus = { uid: 'gen:cactus#9', sprite: 'gen:cactus' as const };
    expect(placementProblem(ROOMS.lago as RoomDef, home, cactus, 26, 32, ROOMS)).toBe('stanza');
  });

  it('the portal stays in the house: not in the guest room either', () => {
    const home = homeOf(null, ROOMS);
    const portal = { uid: `${COLONY_PORTAL.sprite}#1`, sprite: COLONY_PORTAL.sprite };
    const guest = { ...(ROOMS.salone as RoomDef), id: 'coloniaOspiti' as const };
    expect(placementProblem(guest, home, portal, 3, 4, ROOMS)).toBe('stanza');
  });
});

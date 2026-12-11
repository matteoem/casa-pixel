import { describe, expect, it } from 'vitest';
import { newState, type GameState } from '../core/state';
import { ALTAR, BLOCKED, COLONY_ROOM_DEFS, colonyView, JAR_ANT, JAR_NOTE, QUEEN, TWIN, TWIN_FRONT } from './colony';
import { isWalkable } from './geometry';
import { ROOMS } from './rooms';
import type { RoomDef, RoomId } from './types';

const at = (stage: number, drop: GameState['colony']['drop'] = 'museo'): GameState => ({ ...newState(), colony: { ...newState().colony, stage, drop } });
const def = (id: RoomId) => ROOMS[id] as RoomDef;
const has = (d: RoomDef, interact: string) => d.placements.some((p) => p.interact === interact);

describe('inside the colony (11/12)', () => {
  it('every room is in ROOMS and every arch leads back the way it came', () => {
    for (const r of COLONY_ROOM_DEFS) {
      expect(ROOMS[r.id]).toBe(r);
      for (const d of r.doors) {
        if (d.to === 'prato') continue;
        const there = def(d.to);
        expect(there.doors.some((b) => b.to === r.id), `${d.to} has no way back to ${r.id}`).toBe(true);
        expect(isWalkable(there, d.arrive.x, d.arrive.y), `${r.id} -> ${d.to}: arrives on a blocked tile`).toBe(true);
      }
    }
  });

  it('a room not rebuilt is behind a caved-in passage, which is gone with its stage', () => {
    const hall = (stage: number) => colonyView(def('coloniaRegina'), at(stage));
    const base = def('coloniaRegina');
    const blockedTo = (d: RoomDef) => base.doors.filter((door) => d.placements.some((p) => p.interact === BLOCKED && p.x === door.x && p.y === door.y)).map((door) => door.to);
    expect(blockedTo(hall(1))).toEqual(['coloniaNursery', 'coloniaMagazzino', 'coloniaOspiti']);
    expect(blockedTo(hall(4))).toEqual(['coloniaOspiti']);
    expect(blockedTo(hall(5))).toEqual([]);
    const toStore = base.doors.find((d) => d.to === 'coloniaMagazzino')!;
    expect(isWalkable(hall(1), toStore.x, toStore.y)).toBe(false);
    expect(isWalkable(hall(2), toStore.x, toStore.y)).toBe(true);
  });

  it('the Decana leaves the meadow for the storeroom; the queen comes back with stage 5', () => {
    expect(has(colonyView(def('prato'), at(1)), 'decana')).toBe(true);
    expect(has(colonyView(def('prato'), at(2)), 'decana')).toBe(false);
    expect(has(colonyView(def('coloniaMagazzino'), at(2)), 'decana')).toBe(true);
    expect(has(colonyView(def('coloniaRegina'), at(4)), QUEEN)).toBe(false);
    expect(has(colonyView(def('coloniaRegina'), at(5)), QUEEN)).toBe(true);
  });

  it('the jar ant leaves the museum with the Drop; the altar is there once it is set', () => {
    expect(has(colonyView(def('museo'), at(5)), JAR_ANT)).toBe(true);
    expect(has(colonyView(def('museo'), at(5, 'portata')), JAR_ANT)).toBe(false);
    expect(has(colonyView(def('coloniaRegina'), at(5, 'portata')), JAR_ANT)).toBe(true);
    expect(has(colonyView(def('coloniaRegina'), at(5, 'portata')), ALTAR)).toBe(false);
    expect(has(colonyView(def('coloniaRegina'), at(5, 'altare')), ALTAR)).toBe(true);
    expect(has(colonyView(def('museo'), at(5, 'portata')), JAR_NOTE)).toBe(true);
    expect(has(colonyView(def('museo'), at(5)), JAR_NOTE)).toBe(false);
  });

  it('the twin of the portal stands by the pier once she came through, in front of it free sand', () => {
    const island = (twin: boolean) => colonyView(def('isola'), { ...at(1), colony: { ...at(1).colony, twin } });
    expect(has(island(false), TWIN)).toBe(false);
    expect(has(island(true), TWIN)).toBe(true);
    expect(isWalkable(island(true), TWIN_FRONT.x, TWIN_FRONT.y)).toBe(true);
  });
});

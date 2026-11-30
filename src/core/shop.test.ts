import { describe, expect, it } from 'vitest';
import { buy, POSTER_SLOTS, posterWhere, receiveGifts } from './shop';
import { homeOf, placementOf, toBackpack } from './home';
import './catalog';
import { newState, type GameState } from './state';
import { isWalkable } from '../world/geometry';
import { ROOMS } from '../world/rooms';

// level and quizzes enough for everything (what the shop asks is tested in gating.test.ts)
const rich = (coins: number): GameState => ({ ...newState(), coins, xp: 5000, quizTotal: 1000 });
const item = { id: 'gatto', price: 40 };

function owning(...ids: string[]): GameState {
  let s = rich(10_000);
  for (const id of ids) {
    const r = buy(s, { id, price: 1 });
    if (!r.ok) throw new Error('purchase failed');
    s = r.state;
  }
  return s;
}

describe('poster spots', () => {
  it('every spot is on a free stretch of back wall (no window, door or other wall decoration)', () => {
    for (const slot of POSTER_SLOTS) {
      const room = ROOMS[slot.room];
      expect(room, slot.id).toBeDefined();
      if (!room) continue;
      expect(slot.x > 0 && slot.x < room.width - 1, `${slot.id} inside`).toBe(true);
      expect(room.windows?.includes(slot.x) ?? false, `${slot.id} window`).toBe(false);
      expect(room.doors.some((d) => d.y === 2 && d.x === slot.x), `${slot.id} door`).toBe(false);
      const clash = room.placements.find((p) => (p.layer ?? 'object') === 'wall' && slot.x >= p.x && slot.x < p.x + (p.w ?? 1));
      expect(clash?.sprite, `${slot.id} wall decoration`).toBeUndefined();
    }
  });

  it('spots have unique ids and readable labels', () => {
    expect(new Set(POSTER_SLOTS.map((s) => s.id)).size).toBe(POSTER_SLOTS.length);
    for (const s of POSTER_SLOTS) expect(s.label.length).toBeGreaterThan(3);
  });

  it('new posters go first to spots she can walk up to', () => {
    const firstReachable = POSTER_SLOTS.filter((s) => {
      const room = ROOMS[s.room];
      return room ? isWalkable(room, s.x, 3) : false;
    });
    expect(firstReachable.length).toBeGreaterThan(3);
    const r = buy(rich(100), item);
    if (!r.ok) throw new Error('failed');
    const at = posterWhere(r.state, 'gatto');
    const room = at && at !== 'zaino' ? ROOMS[at.room] : undefined;
    expect(room && at && at !== 'zaino' ? isWalkable(room, at.x, 3) : false).toBe(true);
  });
});

describe('poster shop', () => {
  it('buying spends the coins, keeps the poster and hangs it, like a picture, in the first free spot', () => {
    const r = buy(rich(100), item);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.state.coins).toBe(60);
    expect(r.state.owned).toContain('gatto');
    const first = POSTER_SLOTS[0];
    expect(posterWhere(r.state, 'gatto')).toMatchObject({ room: first?.room, x: first?.x });
    expect(r.where).toBe(first?.label);
    // a piece of the house like any other: it shows the poster and opens it
    const piece = homeOf(r.state.home, ROOMS).placed.find((p) => p.uid === 'poster:gatto');
    expect(piece && placementOf(piece, piece.x, piece.y, ROOMS)).toMatchObject({ layer: 'wall', interact: 'poster:gatto' });
  });

  it('not enough coins: nothing changes', () => {
    expect(buy(rich(10), item)).toEqual({ ok: false, reason: 'monetine' });
  });

  it('the same item cannot be bought twice', () => {
    const first = buy(rich(200), item);
    if (!first.ok) throw new Error('first purchase failed');
    expect(buy(first.state, item)).toEqual({ ok: false, reason: 'già tuo' });
  });

  it('things that are not posters (music) are owned but never hung', () => {
    const r = buy(rich(200), { id: 'music:spring', price: 50 });
    if (!r.ok) throw new Error('failed');
    expect(r.where).toBe('');
    expect(posterWhere(r.state, 'music:spring')).toBeNull();
    expect(r.state.owned).toContain('music:spring');
  });

  it('when the walls are full the poster goes in the backpack', () => {
    const s = owning(...POSTER_SLOTS.map((_, i) => `p${i}`));
    const extra = buy(s, { id: 'extra', price: 1 });
    expect(extra.ok).toBe(true);
    if (extra.ok) expect(posterWhere(extra.state, 'extra')).toBe('zaino');
  });
});

describe('gifted posters', () => {
  it('arrive already owned and hung in the first free spot; only once', () => {
    const s = owning('altro');
    const r = receiveGifts(s, [{ id: 'dono', gift: true }, { id: 'in-vendita' }]);
    expect(r.newly).toEqual(['dono']);
    expect(r.state.owned).toContain('dono');
    expect(posterWhere(r.state, 'dono')).toMatchObject({ room: POSTER_SLOTS[1]?.room, x: POSTER_SLOTS[1]?.x });
    expect(posterWhere(r.state, 'in-vendita')).toBeNull();
    const again = receiveGifts(r.state, [{ id: 'dono', gift: true }]);
    expect(again.newly).toEqual([]);
    expect(again.state).toBe(r.state);
  });

  it('a gift she put in the backpack stays there', () => {
    const r = receiveGifts(newState(), [{ id: 'dono', gift: true }]);
    const down = { ...r.state, home: toBackpack(homeOf(r.state.home, ROOMS), 'poster:dono') };
    expect(posterWhere(receiveGifts(down, [{ id: 'dono', gift: true }]).state, 'dono')).toBe('zaino');
  });
});

import { describe, expect, it } from 'vitest';
import { buy, movePoster, POSTER_SLOTS, posterSlotOf, receiveGifts } from './shop';
import { newState, type GameState } from './state';
import { isWalkable } from '../world/geometry';
import { ROOMS } from '../world/rooms';

const rich = (coins: number): GameState => ({ ...newState(), coins });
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
    const room = ROOMS[POSTER_SLOTS.find((s) => s.id === r.slot)?.room ?? 'salone'];
    const slot = POSTER_SLOTS.find((s) => s.id === r.slot);
    expect(room && slot ? isWalkable(room, slot.x, 3) : false).toBe(true);
  });
});

describe('poster shop', () => {
  it('buying spends the coins, keeps the poster and hangs it in the first free spot', () => {
    const r = buy(rich(100), item);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.state.coins).toBe(60);
    expect(r.state.owned).toContain('gatto');
    expect(r.slot).toBe(POSTER_SLOTS[0]?.id);
    expect(r.state.placed[r.slot]).toBe('gatto');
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
    expect(r.slot).toBe('');
    expect(Object.values(r.state.placed)).not.toContain('music:spring');
    expect(r.state.owned).toContain('music:spring');
  });

  it('when the walls are full she can still buy', () => {
    const s = owning(...POSTER_SLOTS.map((_, i) => `p${i}`));
    const extra = buy(s, { id: 'extra', price: 1 });
    expect(extra.ok).toBe(true);
    if (extra.ok) expect(extra.slot).toBe('');
  });
});

describe('moving posters', () => {
  const [a, b] = [POSTER_SLOTS[0]?.id ?? '', POSTER_SLOTS[1]?.id ?? ''];

  it('moves a poster to a free spot', () => {
    const s = owning('gatto');
    const free = POSTER_SLOTS[5]?.id ?? '';
    const moved = movePoster(s, 'gatto', free);
    expect(posterSlotOf(moved, 'gatto')).toBe(free);
    expect(moved.placed[a]).toBeUndefined();
  });

  it('moving onto an occupied spot swaps the two posters', () => {
    const s = owning('gatto', 'cane');
    expect(posterSlotOf(s, 'gatto')).toBe(a);
    expect(posterSlotOf(s, 'cane')).toBe(b);
    const swapped = movePoster(s, 'gatto', b);
    expect(posterSlotOf(swapped, 'gatto')).toBe(b);
    expect(posterSlotOf(swapped, 'cane')).toBe(a);
  });

  it('taking a poster down keeps it owned but unhung', () => {
    const s = movePoster(owning('gatto'), 'gatto', null);
    expect(posterSlotOf(s, 'gatto')).toBeNull();
    expect(s.owned).toContain('gatto');
  });

  it('an unhung poster can be hung again', () => {
    const down = movePoster(owning('gatto'), 'gatto', null);
    expect(posterSlotOf(movePoster(down, 'gatto', b), 'gatto')).toBe(b);
  });

  it('only posters she owns can be moved', () => {
    const s = owning('gatto');
    expect(movePoster(s, 'non-mio', b)).toBe(s);
  });
});

describe('gifted posters', () => {
  it('arrive already owned and hung in the first free spot; only once', () => {
    const s = { ...newState(), placed: { [POSTER_SLOTS[0]?.id ?? '']: 'altro' }, owned: ['altro'] };
    const r = receiveGifts(s, [{ id: 'dono', gift: true }, { id: 'in-vendita' }]);
    expect(r.newly).toEqual(['dono']);
    expect(r.state.owned).toContain('dono');
    expect(posterSlotOf(r.state, 'dono')).toBe(POSTER_SLOTS[1]?.id);
    expect(posterSlotOf(r.state, 'in-vendita')).toBeNull();
    const again = receiveGifts(r.state, [{ id: 'dono', gift: true }]);
    expect(again.newly).toEqual([]);
    expect(again.state).toBe(r.state);
  });

  it('a gift she took down stays down', () => {
    const r = receiveGifts(newState(), [{ id: 'dono', gift: true }]);
    const down = movePoster(r.state, 'dono', null);
    expect(posterSlotOf(receiveGifts(down, [{ id: 'dono', gift: true }]).state, 'dono')).toBeNull();
  });
});

import { describe, expect, it } from 'vitest';
import { FISH_HALL, INSECT_HALL } from './museum';
import { hasSprite } from '../art/sprites';
import { FURNITURE } from '../art/furniture';
import { TILES } from '../art/tiles';
import { SCREEN_TILES_H, SCREEN_TILES_W } from '../config';
import { FLAVOR } from '../content/flavor';
import { exitDirection, interactionAt, isWalkable } from './geometry';
import { ROOMS, START } from './rooms';
import type { RoomDef } from './types';

const rooms = Object.values(ROOMS) as RoomDef[];
const salone = ROOMS.salone as RoomDef;
const cucina = ROOMS.cucina as RoomDef;

describe('room geometry', () => {
  it('walls block and the floor is free', () => {
    expect(isWalkable(salone, 0, 6)).toBe(false); // left trim
    expect(isWalkable(salone, 5, 2)).toBe(false); // back wall, last row
    expect(isWalkable(salone, 5, 10)).toBe(false); // bottom trim
    expect(isWalkable(salone, 4, 6)).toBe(true);
  });

  it('doors are walkable gaps in the wall', () => {
    expect(isWalkable(salone, 13, 2)).toBe(true);
    expect(isWalkable(salone, 0, 4)).toBe(true);
  });

  it('furniture blocks its whole footprint, rugs do not', () => {
    expect(isWalkable(salone, 8, 5)).toBe(false); // table
    expect(isWalkable(salone, 10, 6)).toBe(false); // table, last row and column
    expect(isWalkable(salone, 6, 4)).toBe(true); // rug only
  });

  it('facing the back wall examines what hangs on it', () => {
    expect(interactionAt(cucina, 7, 2)).toBe('portaIngresso');
    expect(interactionAt(cucina, 5, 2)).toBe('finestra');
    expect(interactionAt(salone, 2, 2)).toBe('applique');
    expect(interactionAt(salone, 5, 2)).toBe('muro');
  });

  it('exit direction follows the wall the door is in', () => {
    const [toCamera, toCucina, toCorridoio] = salone.doors;
    expect(toCamera && exitDirection(salone, toCamera)).toBe('up');
    expect(toCucina && exitDirection(salone, toCucina)).toBe('up');
    expect(toCorridoio && exitDirection(salone, toCorridoio)).toBe('left');
    const back = cucina.doors[0];
    expect(back && exitDirection(cucina, back)).toBe('down');
  });
});

describe('house data is consistent', () => {
  it('rooms fit on one screen, except the big ones where the camera follows her (the museum halls, the lake, the Deep Waters, the Island, the Prato Alto)', () => {
    const big = new Set<string>([FISH_HALL, INSECT_HALL, 'lago', 'abissi', 'isola', 'prato']);
    for (const r of rooms) {
      if (big.has(r.id)) continue;
      expect(r.width, r.id).toBeLessThanOrEqual(SCREEN_TILES_W);
      expect(r.height, r.id).toBeLessThanOrEqual(SCREEN_TILES_H);
    }
  });

  it('every door into a built room lands on a walkable tile inside it', () => {
    for (const r of rooms) {
      for (const d of r.doors) {
        const target = ROOMS[d.to];
        if (!target) continue;
        expect(isWalkable(target, d.arrive.x, d.arrive.y), `${r.id} -> ${d.to}`).toBe(true);
        expect(d.arrive.x > 0 && d.arrive.y > 2, `${r.id} -> ${d.to} arrives inside`).toBe(true);
      }
    }
  });

  it('the tile in front of every door is free, so doors are reachable', () => {
    for (const r of rooms) {
      for (const d of r.doors) {
        const inside = d.y <= 2 ? { x: d.x, y: d.y + 1 } : d.x === 0 ? { x: 1, y: d.y } : d.x === r.width - 1 ? { x: d.x - 1, y: d.y } : { x: d.x, y: d.y - 1 };
        expect(isWalkable(r, inside.x, inside.y), `${r.id} door to ${d.to}`).toBe(true);
      }
    }
  });

  it('the start position is walkable', () => {
    const room = ROOMS[START.room] as RoomDef;
    expect(isWalkable(room, START.x, START.y)).toBe(true);
  });

  it('the game does not start next to a door (one step back by mistake and she would be outside)', () => {
    const room = ROOMS[START.room] as RoomDef;
    for (const d of room.doors) expect(Math.abs(d.x - START.x) + Math.abs(d.y - START.y), `door to ${d.to}`).toBeGreaterThan(2);
  });

  it('every sprite, tile and interaction referenced by a room exists', () => {
    for (const r of rooms) {
      for (const f of r.floor) expect(TILES[f], f).toBeDefined();
      for (const p of r.placements) {
        if (p.sprite.startsWith('gen:')) expect(hasSprite('furniture', p.sprite.slice(4)), p.sprite).toBe(true);
        else expect(FURNITURE[p.sprite as keyof typeof FURNITURE], p.sprite).toBeDefined();
        // 'kind:detail' ids (trophies, pedestals) are answered by the game itself
        if (p.interact && !p.interact.includes(':')) expect(FLAVOR[p.interact], p.interact).toBeDefined();
      }
    }
  });
});

describe('saved houses', () => {
  it('every movable piece has a stable name, unique in its room', () => {
    for (const r of rooms) {
      const ids = r.placements.filter((p) => !p.fixed).map((p) => p.id);
      for (const id of ids) expect(id, `${r.id}: a movable piece without id`).toBeTruthy();
      expect(new Set(ids).size, r.id).toBe(ids.length);
    }
  });
});

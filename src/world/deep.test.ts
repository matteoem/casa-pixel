import { describe, expect, it } from 'vitest';
import { DEEP_MAP } from '../content/deep';
import { DELTA, isSailable, isWalkable } from './geometry';
import { DEEP, DEEP_ARRIVE, DEEP_EXIT_Y, DEEP_SPOTS, ISLAND_DOCK } from './deep';
import { BRIDGE, CANAL, CANAL_ARRIVE, CANAL_END_Y, CANAL_REEDS, LAKE, MOORING } from './lake';
import type { RoomDef } from './types';

/** every tile the boat can reach from a tile */
function sailable(room: RoomDef, from: { x: number; y: number }): Set<string> {
  const seen = new Set([`${from.x},${from.y}`]);
  const todo = [[from.x, from.y]];
  while (todo.length) {
    const [x, y] = todo.pop()!;
    for (const { dx, dy } of Object.values(DELTA)) {
      const nx = x! + dx;
      const ny = y! + dy;
      if (seen.has(`${nx},${ny}`) || !isSailable(room, nx, ny)) continue;
      seen.add(`${nx},${ny}`);
      todo.push([nx, ny]);
    }
  }
  return seen;
}

describe('the canal and the bridge of the lake', () => {
  // with the trawler the reeds are gone, and while she sails it the moored boat is not there (the scene leaves them out)
  const OPEN: RoomDef = { ...LAKE, placements: LAKE.placements.filter((p) => p.interact !== CANAL_REEDS && p.interact !== 'barcaLago') };
  const wet = sailable(OPEN, MOORING);

  it('the reeds close the canal until then', () => {
    expect(sailable(LAKE, MOORING).has(`${CANAL.x0 + 1},${CANAL_END_Y}`)).toBe(false);
  });

  it('on foot she crosses the canal on the bridge, and only there', () => {
    for (let x = CANAL.x0; x <= CANAL.x1; x++) {
      expect(isWalkable(LAKE, x, BRIDGE.y), `deck ${x}`).toBe(true);
      expect(isWalkable(LAKE, x, BRIDGE.y - 1), `canal ${x}`).toBe(false);
      expect(isWalkable(LAKE, x, BRIDGE.y + 1), `canal ${x}`).toBe(false);
    }
  });

  it('by boat from the mooring she passes under the bridge up to the tunnel, and back from it', () => {
    expect(isSailable(OPEN, MOORING.x, MOORING.y)).toBe(true);
    for (let y = CANAL_END_Y; y <= BRIDGE.y + 3; y++) expect(wet.has(`${CANAL.x0 + 1},${y}`), `canal ${y}`).toBe(true);
    expect(wet.has(`${CANAL_ARRIVE.x},${CANAL_ARRIVE.y}`)).toBe(true);
    expect(CANAL_ARRIVE.y).toBeGreaterThan(CANAL_END_Y);
  });

  it('never through the pier, the rocks or onto land', () => {
    const pier = LAKE.placements.find((p) => p.sprite === 'gen:lakePier')!;
    expect(isSailable(LAKE, pier.x, pier.y)).toBe(false);
    for (const k of wet) {
      const [x, y] = k.split(',').map(Number);
      expect(LAKE_TILE(x!, y!), k).toBe('w');
    }
  });
});

const LAKE_TILE = (x: number, y: number) => LAKE.terrain![y]![x];

describe('the Deep Waters', () => {
  const wet = sailable(DEEP, DEEP_ARRIVE);

  it('a rectangle of tiles: water, reeds, fog and forest only', () => {
    expect(DEEP_MAP.every((r) => r.length === DEEP.width)).toBe(true);
    expect(DEEP_MAP.join('')).toMatch(/^[Twrn]+$/);
  });

  it('from the mouth of the canal the boat reaches every fishing spot and the way back', () => {
    expect(isSailable(DEEP, DEEP_ARRIVE.x, DEEP_ARRIVE.y)).toBe(true);
    for (const s of DEEP_SPOTS) expect(wet.has(`${s.x},${s.y}`), `${s.x},${s.y}`).toBe(true);
    expect([...wet].some((k) => Number(k.split(',')[1]) >= DEEP_EXIT_Y)).toBe(true);
    expect(DEEP_ARRIVE.y).toBeLessThan(DEEP_EXIT_Y);
  });

  it('the fog closes it: the boat never reaches the edge; the landing of the Island is open water, to the north', () => {
    for (const k of wet) {
      const [x, y] = k.split(',').map(Number);
      expect(x! > 0 && x! < DEEP.width - 1 && y! > 0, k).toBe(true);
    }
    expect(wet.has(`${ISLAND_DOCK.x},${ISLAND_DOCK.y}`)).toBe(true);
    expect(Math.min(...[...wet].map((k) => Number(k.split(',')[1])))).toBeLessThanOrEqual(ISLAND_DOCK.y);
  });

  it('the fishing spots are far apart', () => {
    for (const a of DEEP_SPOTS) for (const b of DEEP_SPOTS) if (a !== b) expect(Math.abs(a.x - b.x) + Math.abs(a.y - b.y)).toBeGreaterThan(6);
  });
});

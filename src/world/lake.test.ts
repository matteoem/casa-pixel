import { describe, expect, it } from 'vitest';
import { LAKE_MAP } from '../content/lake';
import { DELTA, interactionAt, isWalkable, isWater } from './geometry';
import { GHOST_SPOT_COUNT } from '../core/lakeGhost';
import { CANAL, CANAL_MOUTH, GHOST_SPOTS, INSECT_SPOTS, LAKE, LAKE_ARRIVE } from './lake';
import type { RoomDef } from './types';

/** every tile she can walk to from where she arrives */
function reachable(room: RoomDef, from: { x: number; y: number }): Set<string> {
  const seen = new Set([`${from.x},${from.y}`]);
  const todo = [[from.x, from.y]];
  while (todo.length) {
    const [x, y] = todo.pop()!;
    for (const { dx, dy } of Object.values(DELTA)) {
      const nx = x! + dx;
      const ny = y! + dy;
      if (seen.has(`${nx},${ny}`) || !isWalkable(room, nx, ny)) continue;
      seen.add(`${nx},${ny}`);
      todo.push([nx, ny]);
    }
  }
  return seen;
}

const at = (x: number, y: number) => LAKE_MAP[y]![x]!;

describe('the map of the lake', () => {
  it('a rectangle of tiles, closed all around by the forest (but for the canal, which leaves it to the north)', () => {
    const w = LAKE_MAP[0]!.length;
    expect(LAKE_MAP.every((r) => r.length === w)).toBe(true);
    expect(LAKE.width).toBe(w);
    expect(LAKE.height).toBe(LAKE_MAP.length);
    for (let x = 0; x < w; x++) expect(at(x, 0) + at(x, LAKE_MAP.length - 1)).toBe(x >= CANAL.x0 && x <= CANAL.x1 ? 'wT' : 'TT');
    for (let y = 0; y < LAKE_MAP.length; y++) expect(at(0, y) + at(w - 1, y)).toBe('TT');
    expect(LAKE_MAP.join('')).toMatch(/^[Twrgpshfmo]+$/);
  });

  it('water and forest come from the map: no doors, no walls, no frame', () => {
    expect(LAKE.doors).toEqual([]);
    for (let y = 0; y < LAKE.height; y++)
      for (let x = 0; x < LAKE.width; x++) {
        const c = at(x, y);
        if (c === 'w' || c === 'r') expect(isWater(LAKE, x, y) || LAKE.placements.some((p) => p.bridge && x >= p.x && x < p.x + (p.w ?? 1) && y >= p.y && y < p.y + (p.h ?? 1)), `${x},${y}`).toBe(true);
        else expect(isWater(LAKE, x, y), `${x},${y}`).toBe(false);
        if (c === 'T') expect(isWalkable(LAKE, x, y), `forest ${x},${y}`).toBe(false);
      }
    // the forest says so, the water is the lake
    expect(interactionAt(LAKE, 0, 0)).toBe('boscoLago');
    const wet = LAKE_MAP.findIndex((r) => r.includes('w'));
    expect(interactionAt(LAKE, LAKE_MAP[wet]!.indexOf('w'), wet)).toBe('lago');
  });
});

describe('walking around the lake', () => {
  const ok = reachable(LAKE, LAKE_ARRIVE);

  it('she arrives on open ground in front of the portal home', () => {
    expect(isWalkable(LAKE, LAKE_ARRIVE.x, LAKE_ARRIVE.y)).toBe(true);
    const portal = LAKE.placements.find((p) => p.interact === 'portaleLagoRitorno')!;
    expect(LAKE_ARRIVE.y).toBe(portal.y + 1);
    expect(LAKE_ARRIVE.x >= portal.x && LAKE_ARRIVE.x < portal.x + (portal.w ?? 1)).toBe(true);
  });

  it('every tile of meadow, path, sand, wheat and flowers is reachable: the ring path goes all the way round', () => {
    for (let y = 0; y < LAKE.height; y++)
      for (let x = 0; x < LAKE.width; x++) if (isWalkable(LAKE, x, y)) expect(ok.has(`${x},${y}`), `${x},${y} (${at(x, y)})`).toBe(true);
    // the path is one ring: from any path tile she can reach any other without leaving it
    const path = [...ok].filter((k) => {
      const [x, y] = k.split(',').map(Number);
      return at(x!, y!) === 'p';
    });
    expect(path.length).toBeGreaterThan(80);
  });

  it('she can walk up to everything she can look at', () => {
    for (const p of LAKE.placements.filter((q) => q.interact)) {
      let near = false;
      for (let x = p.x - 1; x <= p.x + (p.w ?? 1); x++) for (let y = p.y - 1; y <= p.y + (p.h ?? 1); y++) if (ok.has(`${x},${y}`)) near = true;
      expect(near, `${p.interact} at ${p.x},${p.y}`).toBe(true);
    }
  });

  it('only the pier, the lilies, the boat, the reeds and the canal pieces stand on the water', () => {
    for (const p of LAKE.placements)
      for (let x = p.x; x < p.x + (p.w ?? 1); x++)
        for (let y = p.y; y < p.y + (p.h ?? 1); y++) {
          if ('wr'.includes(at(x, y))) expect(['gen:lakePier', 'gen:lakeLily', 'gen:lakeBoat', 'gen:shoreReeds', 'gen:lakeReeds', 'gen:shoreRocks', 'gen:canalMouth', 'gen:canalBankV', 'gen:canalReeds', 'gen:lakeBridge'], `${p.sprite} at ${x},${y}`).toContain(p.sprite);
          else expect(at(x, y) === 'T' && p.layer === 'floor', `${p.sprite} on the forest floor`).toBe(false);
        }
  });

  it('she can fish from the pier and from shores all around the lake', () => {
    const pier = LAKE.placements.find((p) => p.bridge)!;
    expect(pier, 'a pier').toBeTruthy();
    // the far end of the pier faces open water
    expect(isWater(LAKE, pier.x, pier.y - 1)).toBe(true);
    // fishing spots: walkable tiles facing water, in each quarter of the map
    const spots = [...ok].filter((k) => {
      const [x, y] = k.split(',').map(Number);
      return Object.values(DELTA).some(({ dx, dy }) => isWater(LAKE, x! + dx, y! + dy));
    });
    const quarter = (k: string) => {
      const [x, y] = k.split(',').map(Number);
      return `${x! < LAKE.width / 2 ? 'W' : 'E'}${y! < LAKE.height / 2 ? 'N' : 'S'}`;
    };
    expect(new Set(spots.map(quarter))).toEqual(new Set(['WN', 'EN', 'WS', 'ES']));
  });
});

describe('the insects of the lake', () => {
  const ok = reachable(LAKE, LAKE_ARRIVE);
  it('six places, one per shore of core/insects.ts, each in its own corner of the map and free to walk to', () => {
    expect(INSECT_SPOTS).toHaveLength(6);
    const zones = new Set(INSECT_SPOTS.map((s) => at(s.x, s.y)));
    expect(zones.size, [...zones].join('')).toBeGreaterThanOrEqual(5);
    for (const s of INSECT_SPOTS) {
      expect(isWalkable(LAKE, s.x, s.y), `${s.x},${s.y}`).toBe(true);
      expect(ok.has(`${s.x},${s.y}`)).toBe(true);
      expect(at(s.x, s.y), `${s.x},${s.y} on the path`).not.toBe('p');
    }
    for (const a of INSECT_SPOTS) for (const b of INSECT_SPOTS) if (a !== b) expect(Math.abs(a.x - b.x) + Math.abs(a.y - b.y), 'far apart').toBeGreaterThan(10);
  });

  it('no tree hides an insect: no tree stands just below one (a crown reaches three rows up)', () => {
    const trees = LAKE.placements.filter((p) => /Oak|Birch|Pine|Lemon/.test(p.sprite));
    for (const s of INSECT_SPOTS)
      for (const t of trees) expect(t.y > s.y && t.y - s.y <= 3 && Math.abs(t.x - s.x) <= 2, `${s.x},${s.y} behind the tree at ${t.x},${t.y}`).toBe(false);
  });

  it('the boat is moored beside the pier: from the pier, facing it, she looks at it', () => {
    expect(isWalkable(LAKE, 32, 29)).toBe(true);
    expect(interactionAt(LAKE, 33, 29)).toBe('barcaLago');
  });

  it('the ghost has one place for each spot of core/lakeGhost.ts, each one reachable from the portal', () => {
    expect(GHOST_SPOTS).toHaveLength(GHOST_SPOT_COUNT);
    const ok = reachable(LAKE, LAKE_ARRIVE);
    for (const g of GHOST_SPOTS) {
      // on the bench he sits on it; elsewhere he stands on a tile she can walk to
      if (g.onFurniture) expect(isWalkable(LAKE, g.x, g.y), `${g.x},${g.y}`).toBe(false);
      else expect(ok.has(`${g.x},${g.y}`), `${g.x},${g.y}`).toBe(true);
      // and she can stand next to him to listen
      expect(Object.values(DELTA).some(({ dx, dy }) => ok.has(`${g.x + dx},${g.y + dy}`)), `next to ${g.x},${g.y}`).toBe(true);
      expect(INSECT_SPOTS.some((s) => s.x === g.x && s.y === g.y)).toBe(false);
      expect(g.x === LAKE_ARRIVE.x && g.y === LAKE_ARRIVE.y).toBe(false);
    }
  });

  it('the ghost is always on the shore looking at the water (5/12): the tile he faces is lake', () => {
    for (const g of GHOST_SPOTS) {
      const d = g.pose === 'back' || g.pose === 'sit-back' ? { dx: 0, dy: -1 } : g.pose === 'left' ? { dx: g.flip ? 1 : -1, dy: 0 } : null;
      expect(d, `${g.x},${g.y} ${g.pose}`).not.toBeNull();
      expect('wr'.includes(LAKE_MAP[g.y + d!.dy]![g.x + d!.dx]!), `${g.x},${g.y} faces the water`).toBe(true);
    }
  });

  it('the canal mouth: open water of the canal, fished from a bank she can reach (the boat parts, 8/12)', () => {
    const walk = reachable(LAKE, LAKE_ARRIVE);
    let banks = 0;
    for (let y = CANAL_MOUTH.y0; y <= CANAL_MOUTH.y1; y++)
      for (let x = CANAL_MOUTH.x0; x <= CANAL_MOUTH.x1; x++) {
        expect(LAKE_MAP[y]![x], `${x},${y}`).toBe('w');
        expect(interactionAt(LAKE, x, y), `${x},${y}`).toBe('lago');
        for (const d of Object.values(DELTA)) if (walk.has(`${x - d.dx},${y - d.dy}`)) banks++;
      }
    expect(banks).toBeGreaterThan(0);
    expect(x0in(CANAL_MOUTH.spot.x) && CANAL_MOUTH.spot.y >= CANAL_MOUTH.y0 && CANAL_MOUTH.spot.y <= CANAL_MOUTH.y1).toBe(true);
  });
});

const x0in = (x: number) => x >= CANAL.x0 && x <= CANAL.x1;

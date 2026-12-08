import { describe, expect, it } from 'vitest';
import { HALLS } from '../content/museum';
import { ANT_WORKERS } from '../content/antLore';
import { ALL_INSECTS, INSECTS } from '../content/insects';
import { SCREEN_TILES_H, SCREEN_TILES_W } from '../config';
import { covers, DELTA, isWalkable } from './geometry';
import { caseFor, CORNERS, FISH_HALL, INSECT_HALL, MUSEUM_ENTRANCE, MUSEUM_ROOMS, museumRooms } from './museum';
import type { RoomDef } from './types';

/** every tile she can reach from the first door */
function reachable(room: RoomDef): Set<string> {
  const start = room.doors[0]!;
  const seen = new Set([`${start.x},${start.y}`]);
  const todo = [[start.x, start.y]];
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

describe('the cases', () => {
  it('fish by size: small tanks up to 32 px, then medium, long, the dark abyss', () => {
    expect(caseFor('bookmarkMinnow').sprite).toBe('gen:museumTankSmall');
    expect(caseFor('sushiKoi').sprite).toBe('gen:museumTankMedium');
    expect(caseFor('readingAngler').sprite).toBe('gen:museumTankMedium');
    expect(caseFor('parchmentSturgeon').sprite).toBe('gen:museumTankLong');
    expect(caseFor('panettoneWhale').sprite).toBe('gen:museumTankAbyss');
  });
  it('insects in glass cases, the night ones in the dark case, the legendary on an open display', () => {
    const common = INSECTS.find((i) => i.family === 'beetles' && i.kind === 'comune')!;
    const night = INSECTS.find((i) => i.family === 'night' && i.kind === 'comune')!;
    expect(caseFor(common.id).sprite).toBe('gen:insectCase');
    expect(caseFor(night.id).sprite).toBe('gen:insectNightCase');
    for (const l of INSECTS.filter((i) => i.kind === 'leggendario')) expect(caseFor(l.id).open).toBe(true);
  });
});

describe('the museum', () => {
  const rooms = museumRooms();
  const byId = new Map(rooms.map((r) => [r.id, r]));
  const halls = [byId.get(FISH_HALL)!, byId.get(INSECT_HALL)!];
  const cases = (r: RoomDef) => r.placements.filter((p) => p.exhibit);

  it('three rooms: the entrance, the fish hall, the insect hall', () => {
    expect(MUSEUM_ROOMS).toEqual([MUSEUM_ENTRANCE, FISH_HALL, INSECT_HALL]);
  });

  it('every creature has exactly one case, in its hall and in its own corner', () => {
    const shown = rooms.flatMap((r) => cases(r).map((p) => p.exhibit));
    expect([...shown].sort()).toEqual(HALLS.flatMap((h) => h.members).sort());
    for (const r of halls)
      for (const corner of CORNERS[r.id]!) {
        const members = HALLS.find((h) => h.id === corner.hall)!.members;
        for (const p of cases(r).filter((q) => members.includes(q.exhibit!))) {
          expect(p.x >= corner.x0 && p.x + p.w! <= corner.x1 && p.y >= corner.y0 && p.y + p.h! <= corner.y1, `${corner.hall} ${p.exhibit} at ${p.x},${p.y}`).toBe(true);
        }
      }
    expect(cases(byId.get(FISH_HALL)!).every((p) => !ALL_INSECTS.some((i) => i.id === p.exhibit))).toBe(true);
    expect(cases(byId.get(INSECT_HALL)!).every((p) => ALL_INSECTS.some((i) => i.id === p.exhibit))).toBe(true);
  });

  it('no two pieces on the same tile, nothing on a door', () => {
    for (const r of rooms) {
      const taken = new Set<string>();
      for (const p of r.placements) {
        if (p.layer === 'wall') continue;
        for (let x = p.x; x < p.x + (p.w ?? 1); x++)
          for (let y = p.y; y < p.y + (p.h ?? 1); y++) {
            expect(taken.has(`${x},${y}`), `${r.id} ${x},${y}`).toBe(false);
            expect(r.doors.some((d) => d.x === x && d.y === y), `${r.id} door ${x},${y}`).toBe(false);
            taken.add(`${x},${y}`);
          }
      }
    }
  });

  it('no drawing sticks out above the top of the room', () => {
    for (const r of rooms) for (const p of cases(r)) expect((p.y + 2) * 16 - caseFor(p.exhibit!).hPx, `${r.id} ${p.exhibit}`).toBeGreaterThanOrEqual(0);
  });

  it('a case never hides the walkway in front of the case behind it', () => {
    for (const r of halls)
      for (const back of cases(r))
        for (const front of cases(r)) {
          if (front.y <= back.y || front.x >= back.x + back.w! || back.x >= front.x + front.w!) continue;
          // the top tile the front drawing reaches, and the walkway row in front of the back case
          const top = front.y + 2 - Math.ceil(caseFor(front.exhibit!).hPx / 16);
          expect(top, `${r.id} ${front.exhibit} over ${back.exhibit}`).toBeGreaterThan(back.y + 2);
        }
  });

  it('at least two free tiles between two cases side by side', () => {
    for (const r of halls)
      for (const a of cases(r))
        for (const b of cases(r)) {
          if (a === b || a.y !== b.y || b.x < a.x) continue;
          expect(b.x - (a.x + a.w!), `${r.id} ${a.exhibit} ${b.exhibit}`).toBeGreaterThanOrEqual(2);
        }
  });

  it('room to breathe: never more than 6 cases on one screen', () => {
    for (const r of halls)
      for (let x0 = 0; x0 + SCREEN_TILES_W <= r.width; x0++)
        for (let y0 = 0; y0 + SCREEN_TILES_H <= r.height; y0++) {
          // a case counts on the screen when its middle is on it
          const n = cases(r).filter((p) => {
            const cx = p.x + p.w! / 2;
            const cy = p.y + 1;
            return cx >= x0 && cx < x0 + SCREEN_TILES_W && cy >= y0 && cy < y0 + SCREEN_TILES_H;
          }).length;
          expect(n, `${r.id} screen at ${x0},${y0}`).toBeLessThanOrEqual(6);
        }
  });

  it('she can walk up to every case, to every door and to the crack home', () => {
    for (const r of rooms) {
      const ok = reachable(r);
      for (const d of r.doors) expect(ok.has(`${d.x},${d.y}`), `${r.id} door ${d.x},${d.y}`).toBe(true);
      for (const p of r.placements.filter((q) => q.exhibit || q.interact)) {
        let near = false;
        for (let x = 0; x < r.width; x++)
          for (let y = 0; y < r.height; y++)
            if (covers(p, x, y)) for (const { dx, dy } of Object.values(DELTA)) if (ok.has(`${x + dx},${y + dy}`)) near = true;
        expect(near, `${r.id} ${p.exhibit ?? p.interact}`).toBe(true);
      }
    }
    for (const r of halls) expect(r.placements.some((p) => p.interact === 'fessuraMuseo'), r.id).toBe(true);
  });

  it('every corner tells its story: a plaque with its name and at least two pieces of decor', () => {
    for (const r of halls)
      for (const corner of CORNERS[r.id]!) {
        const inside = r.placements.filter((p) => !p.exhibit && p.layer !== 'wall' && p.x >= corner.x0 && p.x + (p.w ?? 1) <= corner.x1 && p.y >= corner.y0 && p.y + (p.h ?? 1) <= corner.y1);
        expect(inside.filter((p) => p.interact === 'targaSala').length, `${corner.hall} plaque`).toBe(1);
        expect(inside.filter((p) => p.interact !== 'targaSala').length, `${corner.hall} decor`).toBeGreaterThanOrEqual(2);
      }
  });

  it('nothing stands right in front of a case: she reads every one from the middle of its front', () => {
    for (const r of halls)
      for (const p of cases(r)) {
        const x = p.x + Math.floor(p.w! / 2);
        expect(isWalkable(r, x, p.y + 2), `${r.id} ${p.exhibit}`).toBe(true);
      }
  });

  it('the doors lead both ways: fish on the left, insects on the right', () => {
    for (const r of rooms)
      for (const d of r.doors) {
        const there = byId.get(d.to)!;
        expect(there, `${r.id} -> ${d.to}`).toBeTruthy();
        const back = there.doors.find((b) => b.to === r.id)!;
        expect(back, `${d.to} back to ${r.id}`).toBeTruthy();
        // arriving just inside the door that leads back
        expect(Math.abs(back.x - d.arrive.x) + Math.abs(back.y - d.arrive.y), `${r.id} -> ${d.to}`).toBe(1);
      }
    const entrance = byId.get(MUSEUM_ENTRANCE)!;
    expect(entrance.doors.find((d) => d.x === 0)!.to).toBe(FISH_HALL);
    expect(entrance.doors.find((d) => d.x === entrance.width - 1)!.to).toBe(INSECT_HALL);
  });
});

describe('the story of the ants', () => {
  it('each ant at work in the entrance keeps her own piece of the story, with her own figure', () => {
    const entrance = museumRooms().find((r) => r.id === MUSEUM_ENTRANCE)!;
    const workers = entrance.placements.filter((p) => p.interact?.startsWith('formicaMuseo:'));
    expect(workers.map((p) => p.interact!.split(':')[1]).sort()).toEqual(Object.keys(ANT_WORKERS).sort());
    for (const p of workers) {
      const w = ANT_WORKERS[p.interact!.split(':')[1]!]!;
      expect(w.sprite).toBe(p.sprite);
      expect(w.lines.length).toBeGreaterThanOrEqual(2);
    }
  });
});

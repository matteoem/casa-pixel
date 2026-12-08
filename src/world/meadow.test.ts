import { describe, expect, it } from 'vitest';
import { MATERIAL_SPOTS } from '../core/colony';
import { outIn } from '../core/insects';
import { ISLAND_MAP } from '../content/island';
import { DELTA, interactionAt, isWalkable } from './geometry';
import { ISLAND, ISLAND_ARRIVE, STUMP_FRONT } from './island';
import { COLONY, COLONY_AT, ELDER, MATERIAL_PLACES, MEADOW, MEADOW_MAP, PRATO_ARRIVE, TINY_SPOTS } from './meadow';
import type { RoomDef } from './types';

/** every tile she can walk to from a tile */
function reach(room: RoomDef, from: { x: number; y: number }): Set<string> {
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

/** she can stand next to it (it may itself be taken: a material, an insect) */
const besideOf = (seen: Set<string>, p: { x: number; y: number }) => Object.values(DELTA).some(({ dx, dy }) => seen.has(`${p.x + dx},${p.y + dy}`));

describe('the Island', () => {
  const seen = reach(ISLAND, ISLAND_ARRIVE);
  it('a rectangle of water, sand and grass', () => {
    expect(ISLAND_MAP.every((r) => r.length === ISLAND.width)).toBe(true);
    expect(ISLAND_MAP.join('')).toMatch(/^[wsg]+$/);
  });
  it('from the pier she reaches the crack of the stump, and boards again from the pier', () => {
    expect(isWalkable(ISLAND, ISLAND_ARRIVE.x, ISLAND_ARRIVE.y)).toBe(true);
    expect(seen.has(`${STUMP_FRONT.x},${STUMP_FRONT.y}`)).toBe(true);
    expect(interactionAt(ISLAND, STUMP_FRONT.x, STUMP_FRONT.y - 1)).toBe('fessuraCeppo');
    expect(interactionAt(ISLAND, ISLAND_ARRIVE.x + 1, ISLAND_ARRIVE.y)).toBe('barcaIsola');
  });
  it('never into the water', () => {
    for (const k of seen) {
      const [x, y] = k.split(',').map(Number);
      const c = ISLAND_MAP[y!]![x!];
      const pier = ISLAND.placements.some((p) => p.bridge && x! >= p.x && x! < p.x + (p.w ?? 1) && y! >= p.y && y! < p.y + (p.h ?? 1));
      expect(c !== 'w' || pier, k).toBe(true);
    }
  });
});

describe('the Prato Alto', () => {
  const seen = reach(MEADOW, PRATO_ARRIVE);
  it('the coarse maze in tiles: grass, earth, moss, the lane', () => {
    expect(MEADOW_MAP.every((r) => r.length === MEADOW.width)).toBe(true);
    expect(MEADOW_MAP.join('')).toMatch(/^[Tgmp]+$/);
    expect(MEADOW.width).toBeGreaterThan(17);
    expect(MEADOW.height).toBeGreaterThan(11);
  });
  it('from the crack she reaches the colony, the Decana, every material place and every Minuscolo', () => {
    expect(isWalkable(MEADOW, PRATO_ARRIVE.x, PRATO_ARRIVE.y)).toBe(true);
    expect(interactionAt(MEADOW, PRATO_ARRIVE.x, PRATO_ARRIVE.y + 1)).toBe('fessuraPrato');
    expect(seen.has(`${COLONY_AT.x + 1},${COLONY_AT.y + COLONY_AT.h}`)).toBe(true);
    expect(interactionAt(MEADOW, COLONY_AT.x + 1, COLONY_AT.y + COLONY_AT.h - 1)).toBe(COLONY);
    const elder = MEADOW.placements.find((p) => p.interact === ELDER)!;
    expect(besideOf(seen, elder)).toBe(true);
    for (const p of [...MATERIAL_PLACES, ...TINY_SPOTS]) {
      expect(isWalkable(MEADOW, p.x, p.y), `${p.x},${p.y}`).toBe(true);
      expect(seen.has(`${p.x},${p.y}`), `${p.x},${p.y}`).toBe(true);
    }
  });
  it('the materials and the Minuscoli in place never close a lane (all of them taken at once)', () => {
    const taken = [...MATERIAL_PLACES, ...TINY_SPOTS];
    const busy: RoomDef = { ...MEADOW, placements: [...MEADOW.placements, ...taken.map((p) => ({ sprite: 'gen:x' as const, x: p.x, y: p.y }))] };
    const seen2 = reach(busy, PRATO_ARRIVE);
    for (const p of taken) expect(besideOf(seen2, p), `${p.x},${p.y}`).toBe(true);
    expect(seen2.has(`${COLONY_AT.x + 1},${COLONY_AT.y + COLONY_AT.h}`)).toBe(true);
  });
  it('as many places as the rules say, all different', () => {
    expect(MATERIAL_PLACES).toHaveLength(MATERIAL_SPOTS);
    expect(TINY_SPOTS).toHaveLength(outIn('prato').spots);
    const all = [...MATERIAL_PLACES, ...TINY_SPOTS].map((p) => `${p.x},${p.y}`);
    expect(new Set(all).size).toBe(all.length);
  });
  it('the walls are drawn: every tile of grass next to the lanes has its tuft over it', () => {
    const tufted = new Set<string>();
    for (const p of MEADOW.placements) if (p.sprite.startsWith('gen:grassWall')) for (let i = 0; i < (p.w ?? 1); i++) tufted.add(`${p.x + i},${p.y}`);
    for (let y = 1; y < MEADOW.height - 1; y++)
      for (let x = 1; x < MEADOW.width - 1; x++) {
        if (MEADOW_MAP[y]![x] !== 'T' || MEADOW_MAP[y - 1]![x] !== 'T') continue;
        expect(tufted.has(`${x},${y}`), `${x},${y}`).toBe(true);
      }
  });
});

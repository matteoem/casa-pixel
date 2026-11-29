import { describe, expect, it } from 'vitest';
import playerSheet from '../assets/player.json';
import { FURNITURE } from './furniture';
import { gridSize, validateGrid, type Grid } from './grid';
import { SIGNS } from './signs';
import { TILES } from './tiles';

function problemsOf(sprites: Record<string, Grid>): string[] {
  return Object.entries(sprites).flatMap(([name, grid]) => validateGrid(name, grid));
}

describe('pixel art data', () => {
  it('tiles are well-formed 16x16 grids', () => {
    expect(problemsOf(TILES)).toEqual([]);
    for (const grid of Object.values(TILES)) expect(gridSize(grid)).toEqual({ width: 16, height: 16 });
  });

  it('road signs are well-formed 32x32 grids with distinct names', () => {
    const grids = Object.fromEntries(Object.entries(SIGNS).map(([k, v]) => [k, v.grid]));
    expect(problemsOf(grids)).toEqual([]);
    for (const g of Object.values(grids)) expect(gridSize(g)).toEqual({ width: 32, height: 32 });
    const names = Object.values(SIGNS).map((s) => s.name);
    expect(new Set(names).size).toBe(names.length);
  });

  it('furniture sprites are well-formed', () => {
    expect(problemsOf(FURNITURE)).toEqual([]);
  });

  it('the player sheet has a standing and two walking frames for every facing', () => {
    for (const facing of ['down', 'up', 'left', 'right']) {
      for (const pose of ['0', '1', '2']) expect(playerSheet.frames).toContain(`${facing}-${pose}`);
    }
    expect(playerSheet.frameWidth).toBeGreaterThan(0);
    expect(playerSheet.frameHeight).toBeGreaterThan(0);
  });
});

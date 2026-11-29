import type { ColorMap } from './palette';

/** A sprite authored as text: one string per row, one character per pixel. '.' = transparent. */
export interface Grid {
  readonly rows: readonly string[];
  readonly map: ColorMap;
}

export const TRANSPARENT = '.';

export function gridSize(grid: Grid): { width: number; height: number } {
  return { width: grid.rows[0]?.length ?? 0, height: grid.rows.length };
}

/** Returns a list of problems (empty = valid): ragged rows or characters missing from the map. */
export function validateGrid(name: string, grid: Grid): string[] {
  const problems: string[] = [];
  const { width } = gridSize(grid);
  grid.rows.forEach((row, y) => {
    if (row.length !== width) problems.push(`${name}: row ${y} has length ${row.length}, expected ${width}`);
    for (const ch of row) {
      if (ch !== TRANSPARENT && !(ch in grid.map)) problems.push(`${name}: row ${y} uses unmapped '${ch}'`);
    }
  });
  return problems;
}

/** Stacks several grids of the same size; later layers paint over earlier ones. */
export function layer(...grids: Grid[]): Grid {
  const base = grids[0];
  if (!base) throw new Error('layer() needs at least one grid');
  const rows = base.rows.map((_, y) =>
    Array.from(base.rows[y] ?? '', (_ch, x) => {
      let out = TRANSPARENT;
      for (const g of grids) {
        const ch = g.rows[y]?.[x] ?? TRANSPARENT;
        if (ch !== TRANSPARENT) out = ch;
      }
      return out;
    }).join(''),
  );
  return { rows, map: Object.assign({}, ...grids.map((g) => g.map)) };
}

/** Mirrors a grid horizontally (used for left-facing frames). */
export function flipX(grid: Grid): Grid {
  return { rows: grid.rows.map((r) => [...r].reverse().join('')), map: grid.map };
}

/** Small drawing helper for bigger sprites where ASCII by hand would be tedious. */
export class Pen {
  private readonly cells: string[][];

  constructor(
    readonly width: number,
    readonly height: number,
  ) {
    this.cells = Array.from({ length: height }, () => Array.from({ length: width }, () => TRANSPARENT));
  }

  px(x: number, y: number, ch: string): this {
    const row = this.cells[y];
    if (row && x >= 0 && x < this.width) row[x] = ch;
    return this;
  }

  rect(x: number, y: number, w: number, h: number, ch: string): this {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.px(i, j, ch);
    return this;
  }

  frame(x: number, y: number, w: number, h: number, ch: string): this {
    this.rect(x, y, w, 1, ch).rect(x, y + h - 1, w, 1, ch);
    return this.rect(x, y, 1, h, ch).rect(x + w - 1, y, 1, h, ch);
  }

  /** Stamps ASCII rows at (x, y); '.' leaves what is underneath. */
  stamp(x: number, y: number, rows: readonly string[]): this {
    rows.forEach((row, j) => [...row].forEach((ch, i) => ch !== TRANSPARENT && this.px(x + i, y + j, ch)));
    return this;
  }

  toGrid(map: ColorMap): Grid {
    return { rows: this.cells.map((r) => r.join('')), map };
  }
}

export function sketch(width: number, height: number, map: ColorMap, draw: (p: Pen) => void): Grid {
  const pen = new Pen(width, height);
  draw(pen);
  return pen.toGrid(map);
}

/** Paints a grid onto a 2D canvas context at (ox, oy). */
export function paint(ctx: CanvasRenderingContext2D, grid: Grid, ox = 0, oy = 0): void {
  grid.rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (ch === undefined || ch === TRANSPARENT) continue;
      const color = grid.map[ch];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(ox + x, oy + y, 1, 1);
    }
  });
}

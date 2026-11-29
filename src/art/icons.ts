import { COOKING_ART } from './cooking';
import { gridSize, paint } from './grid';

/**
 * Ingredient sprites as image URLs for the HTML menus (fridge, recipe book). Drawn once from
 * the same pixel grids as the kitchen; shown with `image-rendering: pixelated`.
 */
const cache = new Map<string, string>();

export function ingredientIcon(id: string): string {
  const hit = cache.get(id);
  if (hit !== undefined) return hit;
  const grid = COOKING_ART[`ing:${id}`];
  let url = '';
  if (grid) {
    const { width, height } = gridSize(grid);
    const c = document.createElement('canvas');
    c.width = width;
    c.height = height;
    const ctx = c.getContext('2d');
    if (ctx) {
      paint(ctx, grid);
      url = c.toDataURL();
    }
  }
  cache.set(id, url);
  return url;
}

import { spriteUrl } from './sprites';

/** Ingredient sprites as image URLs for the HTML menus (fridge, recipe book). */
export function ingredientIcon(id: string): string {
  return spriteUrl('ingredients', id);
}

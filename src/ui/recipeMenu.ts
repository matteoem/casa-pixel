import { spriteUrl } from '../art/sprites';
import { sfx } from '../audio/sfx';
import type { Recipe } from '../core/cooking';
import { h, type MenuKey, type Modal, type ModalStack } from './modal';

/**
 * The stove's recipe picker: a grid of dishes (picture, name, best stars, what is missing),
 * plus an optional "cook quickly" button. Finger, or pad + A (B leaves).
 * Resolves with the recipe, 'quick', or null.
 */
export interface RecipeChoice {
  readonly recipe: Recipe;
  /** names of the fresh ingredients not in the fridge ("" = ready) */
  readonly missing: string;
  readonly best: number;
}

const COLS = 4;

/**
 * Pad moves in the grid of `count` recipes (rows of `cols`), plus the quick button at index
 * `count`: left/right stay in their row, down goes to the row below (the last tile if that row
 * is shorter), and only from the last row to the quick button.
 */
export function gridMove(sel: number, k: 'left' | 'right' | 'up' | 'down', count: number, cols: number, quick: boolean): number {
  const onQuick = quick && sel === count;
  const row = Math.floor(sel / cols);
  const lastRow = Math.floor((count - 1) / cols);
  if (onQuick) return k === 'up' ? lastRow * cols : sel;
  if (k === 'left') return sel % cols === 0 ? sel : sel - 1;
  if (k === 'right') return sel % cols === cols - 1 || sel === count - 1 ? sel : sel + 1;
  if (k === 'up') return row === 0 ? sel : sel - cols;
  if (row < lastRow) return Math.min(sel + cols, count - 1);
  return quick ? count : sel;
}

export function chooseRecipe(
  hud: HTMLElement,
  modals: ModalStack,
  opts: { readonly title: string; readonly choices: readonly RecipeChoice[]; readonly quick: boolean },
): Promise<Recipe | 'quick' | null> {
  sfx.page();
  return new Promise((resolve) => {
    let sel = 0;
    const tiles = opts.choices.map((c, i) => {
      const stars = c.best ? '★'.repeat(c.best) + '☆'.repeat(3 - c.best) : 'nuova!';
      const t = h('button', `recipe-tile${c.missing ? ' missing' : ''}`, undefined, [
        Object.assign(h('img', 'recipe-tile-pic'), { src: spriteUrl('dishes', c.recipe.id), alt: '' }),
        h('span', 'recipe-tile-name', c.recipe.title),
        h('span', 'recipe-tile-stars', stars),
        h('span', `recipe-tile-status${c.missing ? ' missing' : ''}`, c.missing ? `manca: ${c.missing}` : 'pronto'),
      ]);
      t.onclick = () => done(c.recipe, i);
      return t;
    });
    const quick = opts.quick ? h('button', 'picker-cancel recipe-quick', 'Cucino veloce (senza minigioco)') : null;
    if (quick) quick.onclick = () => done('quick', tiles.length);
    const items: HTMLElement[] = quick ? [...tiles, quick] : tiles;
    const close = h('button', 'phone-close recipe-close', '✕');
    close.onclick = () => done(null, -1);
    const grid = h('div', 'recipe-grid', undefined, tiles);
    const panel = h('div', 'panel recipe-menu', undefined, [
      h('div', 'panel-title', opts.title),
      grid,
      h('div', 'recipe-menu-foot', undefined, [h('div', 'panel-hint', '◀ ▶ ▲ ▼ scegli · A cucina · B esci'), ...(quick ? [quick] : [])]),
      close,
    ]);
    const veil = h('div', 'veil', undefined, [panel]);
    hud.append(veil);
    const highlight = () => {
      items.forEach((el, i) => el.classList.toggle('selected', i === sel));
      items[sel]?.scrollIntoView({ block: 'nearest' });
    };
    function done(result: Recipe | 'quick' | null, _i: number): void {
      if (result) sfx.confirm();
      else sfx.cancel();
      modals.remove(modal);
      veil.remove();
      resolve(result);
    }
    const modal: Modal = {
      onKey(k: MenuKey) {
        if (k === 'left' || k === 'right' || k === 'up' || k === 'down') sel = gridMove(sel, k, tiles.length, COLS, quick !== null);
        else if (k === 'a') return items[sel]?.click();
        else if (k === 'b' || k === 'start') return done(null, -1);
        sfx.move();
        highlight();
      },
    };
    modals.push(modal);
    highlight();
  });
}

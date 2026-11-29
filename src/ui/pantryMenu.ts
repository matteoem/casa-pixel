import { ingredientIcon } from '../art/icons';
import { sfx } from '../audio/sfx';
import { INGREDIENTS } from '../content/cookbook';
import type { PantryView } from '../core/pantry';
import { h, type MenuKey, type Modal, type ModalStack } from './modal';

/**
 * The fridge, as a little inventory: what she has (with how many), the cupboard basics that
 * never run out, what her recipes are missing, and the ingredients still to discover.
 * ▲ ▼ scroll · A / B close.
 */
export function openPantry(
  hud: HTMLElement,
  modals: ModalStack,
  opts: { readonly view: PantryView; readonly note: string; readonly hint: string },
): Promise<void> {
  return new Promise((resolve) => {
    const name = (id: string) => INGREDIENTS[id]?.name ?? id;
    const tile = (id: string, badge: string, kind: 'have' | 'base' | 'missing' | 'locked') => {
      const img = Object.assign(h('img', 'pantry-icon'), { src: ingredientIcon(id), alt: '' });
      return h('div', `pantry-tile ${kind}`, undefined, [
        h('div', 'pantry-pic', undefined, [img, ...(badge ? [h('span', 'pantry-badge', badge)] : [])]),
        h('div', 'pantry-name', kind === 'locked' ? '???' : name(id)),
      ]);
    };
    const section = (title: string, tiles: HTMLElement[], empty: string) =>
      h('div', 'pantry-section', undefined, [h('div', 'quest-title', title), tiles.length ? h('div', 'pantry-grid', undefined, tiles) : h('div', 'app-sub', empty)]);

    const { view } = opts;
    const body = h('div', 'pantry-body', undefined, [
      section('Nel frigo', view.have.map((x) => tile(x.id, `×${x.count}`, 'have')), 'Vuoto. Tocca fare la spesa!'),
      section('Sempre in dispensa', view.base.map((id) => tile(id, '∞', 'base')), ''),
      section('Mancano per le tue ricette', view.missing.map((id) => tile(id, '', 'missing')), 'Hai tutto per le ricette che conosci!'),
      ...(view.locked.length ? [section('Da scoprire', view.locked.map((id) => tile(id, '', 'locked')), '')] : []),
    ]);
    const close = h('button', 'picker-ok', 'Chiudi');
    const panel = h('div', 'panel pantry', undefined, [
      h('div', 'panel-title', 'Il frigo'),
      ...(opts.note ? [h('div', 'pantry-note', opts.note)] : []),
      body,
      h('div', 'pantry-foot', undefined, [h('div', 'panel-hint', opts.hint), close]),
    ]);
    const veil = h('div', 'veil', undefined, [panel]);
    hud.append(veil);
    sfx.open();
    const done = () => {
      sfx.close();
      modals.remove(modal);
      veil.remove();
      resolve();
    };
    const modal: Modal = {
      onKey(k: MenuKey) {
        if (k === 'up' || k === 'down') body.scrollBy({ top: k === 'down' ? 40 : -40 });
        else if (k === 'a' || k === 'b' || k === 'start') done();
      },
    };
    close.onclick = done;
    modals.push(modal);
  });
}

import { hasSprite } from '../art/sprites';
import type { PieceSprite } from '../art/furniture';
import { furnitureDataUrl } from '../art/textures';
import { sfx } from '../audio/sfx';
import { toCollect } from '../core/collect';
import { markTipSeen, type GameState } from '../core/state';
import { now, store } from '../game/store';
import { services } from '../services';
import { h } from './modal';
import { think } from './overlays';
import { photoIds } from './treeScreen';

/**
 * The gift on screen: it wobbles and glows while something she earned waits to be collected
 * (today's advent box, a streak prize, the stamp of a full day) and goes away once collected.
 * Tapping it opens the phone where the thing is.
 */
export function mountGiftButton(hud: HTMLElement, subscribe: (l: (s: GameState) => void) => void): void {
  const name = hasSprite('furniture', 'giftMedium') ? 'gen:giftMedium' : 'gen:parcelClosed';
  const count = h('span', 'gift-count', '');
  const el = h('button', 'gift-button', undefined, [Object.assign(h('img', 'gift-button-pic'), { src: furnitureDataUrl(name as PieceSprite), alt: 'Regalo' }), count]);
  el.hidden = true;
  hud.append(el);
  let shown = false;
  el.onclick = () => {
    const items = toCollect(store.state, now(), photoIds());
    if (!items.length) return;
    sfx.open();
    // the advent's things (box, tree, star) open on its app; anything else is collected on the Calendar
    services().phone.openApp(items.some((i) => i.kind === 'advent' || i.kind === 'tree' || i.kind === 'special') ? 'avvento' : 'calendario');
  };
  subscribe((s) => {
    const items = toCollect(s, now(), photoIds());
    el.hidden = items.length === 0;
    count.textContent = items.length > 1 ? String(items.length) : '';
    count.hidden = items.length < 2;
    if (items.length && !shown) {
      shown = true;
      // the first time ever: say what it is
      const tip = markTipSeen(s, 'regalo');
      if (tip.first) {
        queueMicrotask(() => {
          store.set(tip.state);
          void services().ready.then(() => think(services().hud, services().modals, ['Oh, un regalo!', 'Si apre dal telefono, nel Calendario.']));
        });
      }
    }
    if (!items.length) shown = false;
  });
}

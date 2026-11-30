import { spriteUrl } from '../art/sprites';
import { sfx } from '../audio/sfx';
import { sparkleBurst } from './juice';
import { h, type Modal, type ModalStack } from './modal';

/**
 * Opening a parcel, gacha style: the box wobbles, pops open with a puff of sparkles, the
 * thing rises and spins, then its name. Tap / A to go on (the first tap skips the wait).
 */
export function unbox(hud: HTMLElement, modals: ModalStack, item: { readonly name: string; readonly image: string; readonly note?: string }): Promise<void> {
  return new Promise((resolve) => {
    // the generated box, closed; it pops open on the reveal
    const box = Object.assign(h('img', 'unbox-parcel'), { src: spriteUrl('furniture', 'parcelClosed'), alt: '' });
    const prize = Object.assign(h('img', 'unbox-prize'), { src: item.image, alt: '' });
    const name = h('div', 'unbox-name', item.name);
    const note = h('div', 'unbox-note', item.note ?? 'Nello zaino: lo posi da Arreda, sul telefono.');
    const stage = h('div', 'unbox', undefined, [h('div', 'unbox-rays'), box, prize, name, note, h('div', 'panel-hint', 'tocca o A')]);
    const veil = h('div', 'veil veil-unbox', undefined, [stage]);
    hud.append(veil);
    sfx.whoosh();
    let open = false;
    const timers: number[] = [];
    const reveal = () => {
      if (open) return;
      open = true;
      stage.classList.add('open');
      box.src = spriteUrl('furniture', 'parcelOpen');
      sfx.sparkle();
      sfx.coin();
      const r = stage.getBoundingClientRect();
      sparkleBurst({ x: r.width / 2, y: r.height * 0.45 }, 18);
    };
    // wobble, then pop
    timers.push(window.setTimeout(() => sfx.blip(), 300), window.setTimeout(() => sfx.blip(), 650), window.setTimeout(reveal, 1050));
    const close = () => {
      if (!open) return reveal();
      for (const t of timers) window.clearTimeout(t);
      modals.remove(modal);
      veil.remove();
      resolve();
    };
    const modal: Modal = { onKey: (k) => (k === 'a' || k === 'b' || k === 'start' ? close() : undefined) };
    veil.onclick = close;
    modals.push(modal);
  });
}

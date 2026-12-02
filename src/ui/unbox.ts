import { logEvent } from '../game/log';
import { spriteUrl } from '../art/sprites';
import { sfx } from '../audio/sfx';
import { sparkleBurst } from './juice';
import { h, type Modal, type ModalStack } from './modal';

/**
 * Opening a parcel, gacha style: the box wobbles, pops open with a puff of sparkles, the
 * thing rises and spins, then its name. It cannot be skipped (a tap by mistake would spoil it):
 * tap / A goes on only once the show is over. `spit`: the "box" is a creature (a fish) and the
 * thing pops out of its mouth, on the right, instead of rising from inside. `nobox`: no box at
 * all (a fish just pulled out of the lake: it rises on its own).
 */
export function unbox(hud: HTMLElement, modals: ModalStack, item: { readonly name: string; readonly image: string; readonly note?: string; readonly box?: { readonly closed: string; readonly open: string }; readonly aura?: string; readonly spit?: boolean; readonly nobox?: boolean }): Promise<void> {
  logEvent('unbox', item.name);
  return new Promise((resolve) => {
    // the generated box, closed; it pops open on the reveal
    const box = Object.assign(h('img', 'unbox-parcel'), { src: item.box?.closed ?? spriteUrl('furniture', 'parcelClosed'), alt: '' });
    const prize = Object.assign(h('img', 'unbox-prize'), { src: item.image, alt: '' });
    const name = h('div', 'unbox-name', item.name);
    const note = h('div', 'unbox-note', item.note ?? 'Nello zaino: lo posi da Arreda, sul telefono.');
    const hint = h('div', 'panel-hint unbox-hint', 'tocca o A');
    const stage = h('div', `unbox${item.aura ? ` aura-${item.aura}` : ''}${item.spit ? ' spit' : ''}${item.nobox ? ' nobox' : ''}`, undefined, [h('div', 'unbox-rays'), box, prize, name, note, hint]);
    const veil = h('div', 'veil veil-unbox', undefined, [stage]);
    hud.append(veil);
    sfx.whoosh();
    let open = false;
    const timers: number[] = [];
    const reveal = () => {
      if (open) return;
      open = true;
      stage.classList.add('open');
      box.src = item.box?.open ?? spriteUrl('furniture', 'parcelOpen');
      sfx.sparkle();
      sfx.coin();
      const r = stage.getBoundingClientRect();
      sparkleBurst({ x: r.width / 2, y: r.height * 0.45 }, 18);
    };
    // wobble, then pop
    let done = false;
    timers.push(
      window.setTimeout(() => sfx.blip(), 300),
      window.setTimeout(() => sfx.blip(), 650),
      window.setTimeout(reveal, 1050),
      // the prize has risen and its name is in: now she can go on
      window.setTimeout(() => {
        done = true;
        hint.classList.add('ready');
      }, 2600),
    );
    const close = () => {
      if (!done) return;
      for (const t of timers) window.clearTimeout(t);
      modals.remove(modal);
      veil.remove();
      logEvent('unbox', 'close');
      resolve();
    };
    const modal: Modal = { onKey: (k) => (k === 'a' || k === 'b' || k === 'start' ? close() : undefined) };
    veil.onclick = close;
    modals.push(modal);
  });
}

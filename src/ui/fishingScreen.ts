import { spriteUrl } from '../art/sprites';
import { sfx } from '../audio/sfx';
import { logEvent } from '../game/log';
import { h, type Modal, type ModalStack } from './modal';

/** How long the "!" stays: press A within it. */
const BITE_MS = 1100;
const WAIT_MIN_MS = 1400;
const WAIT_MAX_MS = 4200;

export type CastResult = 'bite' | 'early' | 'late' | null;

/**
 * The fishing screen of the magic lake: the picture of the lake from the pier, A to cast, the
 * float bobbing, then a "!": A in time and something bites. `onCast` takes the cast (the day's
 * casts); false = no cast left, the screen closes. Resolves with how it went, null if she left.
 */
export function openFishing(hud: HTMLElement, modals: ModalStack, onCast: () => boolean, left: () => number): Promise<CastResult> {
  return new Promise((resolve) => {
    const bobber = Object.assign(h('img', 'fishing-bobber'), { src: spriteUrl('ui', 'bobber'), alt: '' });
    const bang = h('div', 'fishing-bang', '!');
    const hint = h('div', 'fishing-hint');
    const count = h('div', 'fishing-count');
    const scene = h('div', 'fishing-scene', undefined, [Object.assign(h('img', 'fishing-bg'), { src: spriteUrl('ui', 'fishingBg'), alt: '' }), bobber, bang, count, hint]);
    const veil = h('div', 'veil veil-fishing', undefined, [scene]);
    hud.append(veil);
    let phase: 'ready' | 'waiting' | 'bite' | 'done' = 'ready';
    let timer = 0;
    const show = () => {
      scene.className = `fishing-scene ${phase}`;
      count.textContent = `Lanci di oggi: ${left()}`;
      hint.textContent = phase === 'ready' ? 'A: lancia la lenza · B: torna a riva' : phase === 'waiting' ? 'Aspetta che abbocchi…' : phase === 'bite' ? 'Ora! Premi A!' : '';
    };
    const finish = (r: CastResult) => {
      if (phase === 'done') return;
      phase = 'done';
      window.clearTimeout(timer);
      modals.remove(modal);
      veil.remove();
      resolve(r);
    };
    const cast = () => {
      if (!onCast()) return finish(null);
      logEvent('fish', 'cast');
      sfx.whoosh();
      phase = 'waiting';
      show();
      timer = window.setTimeout(() => {
        phase = 'bite';
        sfx.sparkle();
        show();
        timer = window.setTimeout(() => finish('late'), BITE_MS);
      }, WAIT_MIN_MS + Math.random() * (WAIT_MAX_MS - WAIT_MIN_MS));
    };
    const press = () => {
      if (phase === 'ready') return cast();
      if (phase === 'waiting') return finish('early');
      if (phase === 'bite') return finish('bite');
    };
    const modal: Modal = {
      onKey(k) {
        if (k === 'a') press();
        else if (k === 'b' && phase === 'ready') finish(null);
      },
    };
    scene.onclick = press;
    modals.push(modal);
    show();
  });
}

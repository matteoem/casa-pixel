import { logEvent } from '../game/log';
import { h, type MenuKey, type Modal, type ModalStack } from './modal';

/**
 * DOM overlays drawn over the game canvas (inside #hud): crisp text at any screen size.
 * Each one is a Modal while open, so the D-pad / A / B drive it; touch works too.
 */

// ---- number picker: "how many errors?" ------------------------------------------------

export function pickNumber(
  hud: HTMLElement,
  modals: ModalStack,
  opts: { title: string; hint?: string; min: number; max: number; value: number },
): Promise<number | null> {
  return new Promise((resolve) => {
    let value = opts.value;
    const num = h('div', 'picker-value', String(value));
    const minus = h('button', 'picker-step', '−');
    const plus = h('button', 'picker-step', '+');
    const ok = h('button', 'picker-ok', 'Conferma');
    const cancel = h('button', 'picker-cancel', 'Annulla');
    const panel = h('div', 'panel picker', undefined, [
      h('div', 'panel-title', opts.title),
      h('div', 'picker-row', undefined, [minus, num, plus]),
      h('div', 'panel-hint', opts.hint ?? '◀ ▶ cambia · A conferma · B annulla'),
      h('div', 'panel-buttons', undefined, [cancel, ok]),
    ]);
    const veil = h('div', 'veil', undefined, [panel]);
    hud.append(veil);
    const set = (v: number) => {
      value = Math.max(opts.min, Math.min(opts.max, v));
      num.textContent = String(value);
    };
    const close = (result: number | null) => {
      modals.remove(modal);
      veil.remove();
      resolve(result);
    };
    const modal: Modal = {
      onKey(k: MenuKey) {
        if (k === 'left') set(value - 1);
        else if (k === 'right') set(value + 1);
        else if (k === 'up') set(value + 5);
        else if (k === 'down') set(value - 5);
        else if (k === 'a') close(value);
        else if (k === 'b' || k === 'start') close(null);
      },
    };
    minus.onclick = () => set(value - 1);
    plus.onclick = () => set(value + 1);
    ok.onclick = () => close(value);
    cancel.onclick = () => close(null);
    modals.push(modal);
  });
}

// ---- choice menu: recipes and similar ---------------------------------------------------

export function choose(
  hud: HTMLElement,
  modals: ModalStack,
  title: string,
  options: readonly string[],
): Promise<number | null> {
  return new Promise((resolve) => {
    let sel = 0;
    const items = options.map((o, i) => {
      const b = h('button', 'choice', o);
      b.onclick = () => close(i);
      return b;
    });
    const list = h('div', 'choice-list', undefined, items);
    const panel = h('div', 'panel', undefined, [h('div', 'panel-title', title), list, h('div', 'panel-hint', '▲ ▼ scegli · A conferma · B annulla')]);
    const veil = h('div', 'veil', undefined, [panel]);
    hud.append(veil);
    const render = () => items.forEach((b, i) => b.classList.toggle('selected', i === sel));
    render();
    const close = (r: number | null) => {
      modals.remove(modal);
      veil.remove();
      resolve(r);
    };
    const modal: Modal = {
      onKey(k) {
        if (k === 'up') sel = (sel + items.length - 1) % items.length;
        else if (k === 'down') sel = (sel + 1) % items.length;
        else if (k === 'a') return close(sel);
        else if (k === 'b' || k === 'start') return close(null);
        render();
        items[sel]?.scrollIntoView({ block: 'nearest' });
      },
    };
    modals.push(modal);
  });
}

// ---- thought bubble with portrait --------------------------------------------------------

/** `voice`: a speaker with no portrait and his own colours (the ghost of the lake: a name, a cooler bubble). */
export function think(hud: HTMLElement, modals: ModalStack, lines: readonly string[], portrait?: string, voice?: { readonly name: string; readonly kind: 'ghost' | 'npc' }): Promise<void> {
  logEvent('think', `${lines.length} righe`);
  return new Promise((resolve) => {
    if (lines.length === 0) return resolve();
    let i = 0;
    const text = h('p', 'thought-text', lines[0]);
    const frame = portrait
      ? h('div', 'portrait-frame', undefined, [Object.assign(h('img', 'portrait'), { src: portrait, alt: '' })])
      : null;
    const bubble = h('div', 'thought-bubble', undefined, [...(voice ? [h('div', 'thought-speaker', voice.name)] : []), text, h('span', 'dialog-next', '▼')]);
    const panel = h('div', voice ? `thought thought-${voice.kind}` : 'thought', undefined, frame ? [bubble, frame] : [bubble]);
    const veil = h('div', 'veil veil-thought', undefined, [panel]);
    hud.append(veil);
    const next = () => {
      i++;
      if (i < lines.length) {
        text.textContent = lines[i] ?? '';
        return;
      }
      modals.remove(modal);
      veil.remove();
      resolve();
    };
    veil.onclick = next;
    const modal: Modal = {
      onKey(k) {
        if (k === 'a' || k === 'b') next();
      },
    };
    modals.push(modal);
  });
}

// ---- fade to black with a little caption ("splash~") -------------------------------------

export function fade(hud: HTMLElement, caption: string, ms = 1100): Promise<void> {
  return new Promise((resolve) => {
    const el = h('div', 'fade', undefined, [h('span', 'fade-caption', caption)]);
    hud.append(el);
    requestAnimationFrame(() => el.classList.add('on'));
    window.setTimeout(() => {
      el.classList.remove('on');
      window.setTimeout(() => {
        el.remove();
        resolve();
      }, 320);
    }, ms);
  });
}

// ---- passphrase prompt (personal content) ---------------------------------------------------

export function askPassphrase(root: HTMLElement, tryIt: (p: string) => Promise<boolean>, opts: { changed?: boolean; onSkip?: () => void } = {}): Promise<void> {
  return new Promise((resolve) => {
    // a long phrase is easier to type when she can see it; iOS must not "correct" the words
    const input = Object.assign(h('input', 'pass-input'), { type: 'text', autocomplete: 'off', placeholder: 'frase segreta', spellcheck: false });
    input.setAttribute('autocorrect', 'off');
    input.setAttribute('autocapitalize', 'none');
    const msg = h('div', 'pass-msg', '');
    const go = h('button', 'picker-ok', 'Entra');
    const skip = h('button', 'pass-skip', 'Gioca senza foto e messaggi');
    const box = h('div', 'panel pass', undefined, [
      h('div', 'panel-title', opts.changed ? 'La frase segreta è cambiata' : 'Ciao! Scrivi la frase segreta'),
      h('div', 'pass-why', opts.changed ? 'Scrivi quella nuova: te la chiedo solo questa volta.' : 'La trovi nel messaggio con il link del gioco. Maiuscole, virgole e spazi non contano. Te la chiedo solo questa volta.'),
      input,
      msg,
      h('div', 'panel-buttons', undefined, [skip, go]),
      h('div', 'pass-safe', 'Con la frase ci sono foto, messaggi e musica, e i progressi vengono salvati anche online. Se salti puoi giocare lo stesso, e inserirla quando vuoi da Impostazioni.'),
    ]);
    const veil = h('div', 'veil veil-solid', undefined, [box]);
    root.append(veil);
    const done = () => {
      veil.remove();
      resolve();
    };
    const attempt = async () => {
      msg.textContent = '…';
      if (await tryIt(input.value)) done();
      else {
        msg.textContent = 'Non è quella, riprova!';
        box.classList.remove('shake');
        void box.offsetWidth;
        box.classList.add('shake');
      }
    };
    go.onclick = () => void attempt();
    input.onkeydown = (e) => {
      if (e.key === 'Enter') void attempt();
      e.stopPropagation();
    };
    skip.onclick = () => {
      opts.onSkip?.();
      done();
    };
    window.setTimeout(() => input.focus(), 50);
  });
}

// ---- picture viewer: a poster or a photo, big, centred ----------------------------------------

export function viewImage(hud: HTMLElement, modals: ModalStack, src: string, title: string, caption = ''): Promise<void> {
  return new Promise((resolve) => {
    const img = Object.assign(h('img', 'viewer-img'), { src, alt: '' });
    const box = h('div', 'viewer', undefined, [img, h('div', 'viewer-title', title), ...(caption ? [h('div', 'viewer-caption', caption)] : []), h('div', 'panel-hint', 'tocca o A per chiudere')]);
    const veil = h('div', 'veil veil-viewer', undefined, [box]);
    hud.append(veil);
    const close = () => {
      modals.remove(modal);
      veil.remove();
      resolve();
    };
    const modal: Modal = { onKey: (k) => (k === 'a' || k === 'b' || k === 'start' ? close() : undefined) };
    veil.onclick = close;
    modals.push(modal);
  });
}

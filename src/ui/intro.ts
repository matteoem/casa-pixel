import playerUrl from '../assets/player.png';
import playerSheet from '../assets/player.json';
import { sfx } from '../audio/sfx';
import { h, type MenuKey, type Modal, type ModalStack } from './modal';

/**
 * First-launch intro, in the spirit of the classic monster-collecting games: a separate screen,
 * his big portrait, text typing out underneath, her name asked, her sprite appearing, then the
 * shrinking transition into the house. The script is data (from the encrypted bundle), so he can
 * rewrite it freely.
 */
export type IntroStep =
  | { readonly say: string }
  | { readonly askName: string }
  | { readonly choose: string; readonly options: readonly string[]; readonly replies?: readonly string[] }
  | { readonly show: 'lei' }
  | { readonly transition: true };

export interface IntroResult {
  readonly name: string | null;
}

/** Fills {nome} in a line. */
function fill(text: string, name: string | null): string {
  return text.replace(/\{nome\}/g, name ?? 'amore');
}

export function runIntro(root: HTMLElement, modals: ModalStack, script: readonly IntroStep[], portrait?: string): Promise<IntroResult> {
  return new Promise((resolve) => {
    let name: string | null = null;
    let i = -1;
    let typing: number | null = null;
    let full = '';
    let shown = 0;
    let onKey: (k: MenuKey) => void = () => {};

    // stage
    const portraitEl = portrait ? h('div', 'intro-portrait', undefined, [Object.assign(h('img'), { src: portrait, alt: '' })]) : h('div');
    const her = h('canvas', 'intro-her') as HTMLCanvasElement;
    const text = h('p', 'intro-text');
    const next = h('span', 'dialog-next', '▼');
    const box = h('div', 'intro-box', undefined, [text, next]);
    const extra = h('div', 'intro-extra');
    const stage = h('div', 'intro-stage', undefined, [portraitEl, her]);
    const veil = h('div', 'intro', undefined, [stage, extra, box]);
    root.append(veil);

    // her sprite, big
    const fw = playerSheet.frameWidth;
    const fh = playerSheet.frameHeight;
    her.width = fw;
    her.height = fh;
    const sheet = new Image();
    sheet.onload = () => {
      const ctx = her.getContext('2d');
      const idx = playerSheet.frames.indexOf('down-0');
      if (ctx) {
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(sheet, idx * fw, 0, fw, fh, 0, 0, fw, fh);
      }
    };
    sheet.src = playerUrl;

    const stopTyping = () => {
      if (typing !== null) window.clearInterval(typing);
      typing = null;
    };
    const type = (line: string) => {
      full = line;
      shown = 0;
      stopTyping();
      box.classList.remove('complete');
      typing = window.setInterval(() => {
        shown = Math.min(full.length, shown + 1);
        if (shown % 2 === 0 && full[shown - 1] !== ' ') sfx.blip();
        text.textContent = full.slice(0, shown);
        if (shown >= full.length) {
          stopTyping();
          box.classList.add('complete');
        }
      }, 26);
    };
    const finishTyping = (): boolean => {
      if (shown < full.length) {
        shown = full.length;
        text.textContent = full;
        stopTyping();
        box.classList.add('complete');
        return true;
      }
      return false;
    };

    const advance = () => {
      i++;
      extra.replaceChildren();
      const step = script[i];
      if (!step) return finish();
      if ('say' in step) {
        type(fill(step.say, name));
        onKey = (k) => {
          if (k === 'a' || k === 'b') {
            if (!finishTyping()) advance();
          }
        };
      } else if ('askName' in step) {
        type(fill(step.askName, name));
        const input = Object.assign(h('input', 'pass-input intro-input'), { type: 'text', maxLength: 16, autocomplete: 'off', placeholder: 'il tuo nome' });
        const ok = h('button', 'picker-ok', 'Ok');
        const submit = () => {
          const v = input.value.trim();
          if (!v) return input.focus();
          name = v;
          sfx.confirm();
          advance();
        };
        ok.onclick = submit;
        input.onkeydown = (e) => {
          e.stopPropagation();
          if (e.key === 'Enter') submit();
        };
        extra.append(h('div', 'intro-name', undefined, [input, ok]));
        window.setTimeout(() => input.focus(), 50);
        onKey = () => {};
      } else if ('choose' in step) {
        type(fill(step.choose, name));
        let sel = 0;
        const buttons = step.options.map((o, k) => {
          const b = h('button', 'choice', fill(o, name));
          b.onclick = () => pick(k);
          return b;
        });
        const render = () => buttons.forEach((b, k) => b.classList.toggle('selected', k === sel));
        const pick = (k: number) => {
          sfx.confirm();
          const reply = step.replies?.[k];
          if (reply) {
            extra.replaceChildren();
            type(fill(reply, name));
            onKey = (key) => {
              if (key === 'a' || key === 'b') {
                if (!finishTyping()) advance();
              }
            };
          } else advance();
        };
        extra.append(h('div', 'intro-choices', undefined, buttons));
        render();
        onKey = (k) => {
          if (k === 'up') sel = (sel + buttons.length - 1) % buttons.length;
          if (k === 'down') sel = (sel + 1) % buttons.length;
          if (k === 'a') return pick(sel);
          render();
        };
      } else if ('show' in step) {
        veil.classList.add('show-her');
        sfx.sparkle();
        advance();
      } else {
        // the classic exit: she shrinks, white flash, into the house
        onKey = () => {};
        box.classList.add('gone');
        veil.classList.add('shrink');
        sfx.whoosh();
        window.setTimeout(() => veil.classList.add('flash'), 900);
        window.setTimeout(finish, 1500);
      }
    };

    const finish = () => {
      stopTyping();
      modals.remove(modal);
      veil.classList.add('flash');
      window.setTimeout(() => veil.remove(), 400);
      resolve({ name });
    };

    const modal: Modal = { onKey: (k) => onKey(k) };
    veil.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).closest('button, input')) return;
      onKey('a');
    });
    modals.push(modal);
    advance();
  });
}

import merchantUrl from '../assets/merchant.png';
import { hasSprite, spriteUrl } from '../art/sprites';
import { sfx } from '../audio/sfx';
import type { Ware } from '../core/merchant';
import { h, type Modal, type ModalStack } from './modal';
import { giftUrl } from './phone';

/** Sprite pixels -> CSS: everything on the stall has the same pixel size (Art Bible §5). */
const GRAIN = 1;
/** his sheet (tools/cut_merchant.py): 8 frames of 23x32 */
const MERCHANT = { w: 23, h: 32, frames: 8, wave: 2, gift: 3 };

const isTicket = (w: Ware): w is Extract<Ware, { kind: 'fishTicket' | 'netTicket' }> => w.kind === 'fishTicket' || w.kind === 'netTicket';

/** An image at the stall's grain (its own size x GRAIN game pixels). */
function pic(src: string, width: number, height: number, cls = 'ware-img'): HTMLImageElement {
  const img = Object.assign(h('img', cls) as HTMLImageElement, { src, alt: '' });
  img.style.width = `calc(var(--px) * ${width * GRAIN})`;
  img.style.height = `calc(var(--px) * ${height * GRAIN})`;
  return img;
}

const has = (name: string) => hasSprite('ui', name);

/** The shelf board: its two ends as drawn, the middle repeated (CSS border-image at the stall's grain). */
function plank(): HTMLElement {
  const el = h('div', 'stall-plank');
  if (has('stallPlank')) el.style.borderImageSource = `url(${spriteUrl('ui', 'stallPlank')})`;
  else el.classList.add('shelf-plank');
  return el;
}
const coin = () => (has('stallCoin') ? pic(spriteUrl('ui', 'stallCoin'), 13, 13, 'stall-coin') : h('span', 'stall-coin', '🪙'));

/** A piece of the stall with a word written on it (the tag with the day or the price, the "Finiti" board). */
function written(name: string, w: number, ht: number, cls: string, text: string): HTMLElement {
  return h('span', cls, undefined, [...(has(name) ? [pic(spriteUrl('ui', name), w, ht, 'piece-img')] : []), h('span', 'piece-text', text)]);
}
const dayTag = (day: number) => written('dayTag', 9, 13, 'day-tag', String(day));

/** Name and line of a ware, for the card under the shelves. */
function wareText(w: Ware): { label: string; note: string } {
  if (isTicket(w)) {
    const fish = w.kind === 'fishTicket';
    return {
      label: fish ? 'Biglietto di pesca' : 'Biglietto del retino',
      note: w.left > 0
        ? `${fish ? '+20 lanci' : '+12 colpi di retino'} al lago · ${w.left === 1 ? 'ne resta 1' : `ne restano ${w.left}`} questo weekend`
        : 'Finiti per questo weekend: sabato ne porta altri',
    };
  }
  if (w.kind === 'adventBox') {
    return { label: `Pacchetto dell'Avvento del ${w.day} dicembre`, note: 'Il regalo di quel giorno, ancora chiuso' };
  }
  return { label: `Stellina dell'Avvento del ${w.day} dicembre`, note: "Rimasta spenta: una decorazione per l'albero" };
}

/** Its name on the stall, for the question before buying. */
export const wareLabel = (w: Ware): string => wareText(w).label;

/** The ware as an object on the shelf: the tickets left (stacked), the sealed box with its day, the star. */
function wareThing(w: Ware): HTMLElement {
  if (isTicket(w)) {
    const name = w.kind;
    if (w.left <= 0) return written('soldOutSign', 20, 15, 'ware-soldout', 'Finiti');
    const one = () => (hasSprite('ui', name) ? pic(spriteUrl('ui', name), 24, 16) : h('span', 'ware-glyph', name === 'fishTicket' ? '🎫' : '🦋'));
    return h('span', `ware-stack n${Math.min(w.left, 2)}`, undefined, Array.from({ length: Math.min(w.left, 2) }, one));
  }
  if (w.kind === 'adventBox') {
    const big = w.day === 24;
    return h('span', 'ware-box', undefined, [pic(giftUrl(big ? 'big' : 'small'), big ? 20 : 16, big ? 20 : 16), dayTag(w.day)]);
  }
  const star = hasSprite('furniture', 'specialStar') ? pic(spriteUrl('furniture', 'specialStar'), 10, 10) : h('span', 'ware-glyph', '★');
  return h('span', 'ware-box', undefined, [star, dayTag(w.day)]);
}

export interface StallOptions {
  /** the ware selected when it opens */
  readonly start?: number;
  /** his pose for a moment: hello when she arrives, the gift right after a purchase */
  readonly pose?: 'wave' | 'gift';
  /** her coins before the purchase just made: the purse counts down to the new amount */
  readonly coinsBefore?: number;
  /** "Meno animazioni": he stands still, nothing counts or bounces */
  readonly calm?: boolean;
}

/**
 * The merchant's stall: an awning, him on the left with her purse, his wares on two shelves (his
 * tickets; what she missed of her calendar), the card of the chosen ware below. Resolves with the
 * index chosen (A), or null (B). Wares she can't take now stay on the shelf: she sees what to save for.
 */
export function merchantShop(hud: HTMLElement, modals: ModalStack, wares: readonly Ware[], coins: number, opts: StallOptions = {}): Promise<number | null> {
  return new Promise((resolve) => {
    let sel = Math.max(0, Math.min(opts.start ?? 0, wares.length - 1));
    const slots = wares.map((w, i) => {
      const dear = coins < w.price && !(isTicket(w) && w.left <= 0);
      const b = h('button', `ware-slot${dear ? ' dear' : ''}`, undefined, [
        h('span', 'ware-thing', undefined, [wareThing(w)]),
        ...(isTicket(w) && w.left <= 0 ? [] : [written('priceTag', 14, 11, 'price-tag', String(w.price))]),
      ]);
      b.onclick = () => {
        if (sel === i) close(i);
        else {
          sel = i;
          render();
        }
      };
      return b;
    });
    const shelf = (title: string, idx: number[]) =>
      h('div', 'stall-shelf', undefined, [h('div', 'stall-shelf-title', title), h('div', 'stall-row', undefined, idx.map((i) => slots[i]!)), plank()]);
    const tickets = wares.flatMap((w, i) => (isTicket(w) ? [i] : []));
    const boxes = wares.flatMap((w, i) => (w.kind === 'adventBox' ? [i] : []));
    const stars = wares.flatMap((w, i) => (w.kind === 'adventStar' ? [i] : []));
    const shelves = h('div', 'stall-shelves', undefined, [
      shelf('I biglietti', tickets),
      ...(boxes.length ? [shelf('I pacchetti del tuo calendario', boxes)] : []),
      ...(stars.length ? [shelf('Le stelline del tuo calendario', stars)] : []),
    ]);

    const him = h('div', `stall-merchant${opts.calm ? '' : ' breathing'}`);
    him.style.backgroundImage = `url(${merchantUrl})`;
    const setPose = (frame: number | null) => him.style.setProperty('--frame', String(frame ?? 0));
    if (opts.pose) {
      him.classList.add('posing');
      setPose(opts.pose === 'wave' ? MERCHANT.wave : MERCHANT.gift);
      window.setTimeout(() => {
        him.classList.remove('posing');
        setPose(null);
      }, 1300);
    }
    const num = h('span', 'purse-num', String(opts.coinsBefore ?? coins));
    const bag = has('coinPurse') ? pic(spriteUrl('ui', 'coinPurse'), 24, 27, 'purse-img') : coin();
    const purse = h('div', 'stall-purse', undefined, [bag, h('span', 'purse-count', undefined, [num, h('span', 'purse-label', 'monetine')])]);
    if (opts.coinsBefore !== undefined && opts.coinsBefore !== coins && !opts.calm) {
      const from = opts.coinsBefore;
      const t0 = performance.now();
      purse.classList.add('pop');
      const tick = (t: number) => {
        const k = Math.min(1, (t - t0) / 600);
        num.textContent = String(Math.round(from + (coins - from) * k));
        if (k < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    } else num.textContent = String(coins);

    const name = h('div', 'stall-name');
    const note = h('div', 'stall-note');
    const price = h('div', 'stall-price');
    const awning = h('div', 'stall-awning');
    if (has('stallAwning')) {
      awning.style.background = `url(${spriteUrl('ui', 'stallAwning')}) 0 0 / calc(var(--px) * ${7 * GRAIN}) 100% repeat-x`;
      awning.classList.add('drawn');
    }
    const panel = h('div', 'panel stall', undefined, [
      awning,
      h('div', 'stall-inside', undefined, [
        h('div', 'stall-side', undefined, [h('div', 'stall-sign', 'Il mercante'), him, purse]),
        h('div', 'stall-main', undefined, [shelves, h('div', 'stall-card', undefined, [name, note, price])]),
      ]),
      h('div', 'panel-hint', '✚ scegli · A compra · B saluta'),
    ]);
    const veil = h('div', 'veil', undefined, [panel]);
    hud.append(veil);

    const render = () => {
      slots.forEach((b, i) => b.classList.toggle('selected', i === sel));
      const w = wares[sel];
      if (!w) return;
      const t = wareText(w);
      name.textContent = t.label;
      note.textContent = t.note;
      const short = w.price - coins;
      const gone = isTicket(w) && w.left <= 0;
      price.replaceChildren(
        ...(gone ? [] : [h('span', 'price-num', String(w.price)), coin()]),
        ...(!gone && short > 0 ? [h('span', 'stall-short', `ti mancano ${short} monetine`)] : []),
      );
      // the whole shelf, plank included, comes into view
      (slots[sel]?.closest('.stall-shelf') ?? slots[sel])?.scrollIntoView({ block: 'nearest' });
    };
    render();
    if (opts.start !== undefined && opts.coinsBefore !== undefined && !opts.calm) slots[sel]?.classList.add('pop');

    /** up/down: the nearest ware on the row above/below (the shelves wrap, so by position on screen) */
    const vertical = (dir: -1 | 1): number => {
      const r0 = slots[sel]!.getBoundingClientRect();
      let best = sel;
      let bestScore = Infinity;
      slots.forEach((b, i) => {
        const r = b.getBoundingClientRect();
        const dy = (r.top - r0.top) * dir;
        if (dy < r0.height / 2) return;
        const score = dy * 4 + Math.abs(r.left + r.width / 2 - (r0.left + r0.width / 2));
        if (score < bestScore) {
          bestScore = score;
          best = i;
        }
      });
      return best;
    };
    const close = (r: number | null) => {
      modals.remove(modal);
      veil.remove();
      resolve(r);
    };
    const modal: Modal = {
      onKey(k) {
        const before = sel;
        if (k === 'left') sel = (sel + slots.length - 1) % slots.length;
        else if (k === 'right') sel = (sel + 1) % slots.length;
        else if (k === 'up') sel = vertical(-1);
        else if (k === 'down') sel = vertical(1);
        else if (k === 'a') return close(sel);
        else if (k === 'b' || k === 'start') return close(null);
        if (sel !== before) sfx.move();
        render();
      },
    };
    modals.push(modal);
  });
}

import { hasSprite, spriteUrl } from '../art/sprites';
import { sfx } from '../audio/sfx';
import { MATERIAL_WORDS } from '../content/colony';
import { MATERIALS, type Material } from '../core/colony';
import { h, type Modal, type ModalStack } from './modal';

/**
 * The colony's counter (the Decana's pieces to build, the queen's shop): the same idea as the
 * merchant's stall (ui/merchantScreen.ts, its CSS): who sells on the left with what she has, the
 * pieces drawn on shelves, the card of the chosen one below with its cost in icons, the missing
 * ones in red. Resolves with the index chosen (A, counted across the shelves in order) or null (B).
 * A piece she can't pay stays on the shelf: she sees what to save for.
 */

export interface StallCost {
  readonly coins?: number;
  readonly mats: Readonly<Partial<Record<Material, number>>>;
  readonly dust: number;
}
export interface StallPiece {
  readonly image: string;
  readonly name: string;
  readonly note: string;
  /** null: nothing to pay (already built, or a gift) */
  readonly cost: StallCost | null;
  /** greyed, with this word under it ("Fatto") */
  readonly done?: string;
}
export interface StallHave {
  readonly coins: number;
  readonly mats: Readonly<Partial<Record<Material, number>>>;
  readonly dust: number;
}
export interface ColonyStallOptions {
  readonly sign: string;
  readonly face: string;
  readonly shelves: readonly { readonly title: string; readonly pieces: readonly StallPiece[] }[];
  readonly have: StallHave;
  readonly hint: string;
  readonly start?: number;
}

const MAT_ICON: Readonly<Record<Material, string>> = { seed: 'matSeed', dew: 'matDew', petal: 'matPetal', crumb: 'matCrumb', twig: 'matTwig', resin: 'matResin' };

/** A picture at its own size in game pixels (read when it loads: the pieces have all sizes). */
function pic(src: string, cls = 'ware-img'): HTMLImageElement {
  const img = Object.assign(h('img', cls) as HTMLImageElement, { src, alt: '' });
  const size = () => {
    img.style.width = `calc(var(--px) * ${img.naturalWidth})`;
    img.style.height = `calc(var(--px) * ${img.naturalHeight})`;
  };
  if (img.complete && img.naturalWidth) size();
  else img.onload = size;
  return img;
}

/** The shelf board, as the merchant's (its two ends drawn, the middle repeated). */
function plank(): HTMLElement {
  const el = h('div', 'stall-plank');
  if (hasSprite('ui', 'stallPlank')) el.style.borderImageSource = `url(${spriteUrl('ui', 'stallPlank')})`;
  else el.classList.add('shelf-plank');
  return el;
}

const icon = (name: string, fallback: string) => (hasSprite('ui', name) ? pic(spriteUrl('ui', name), 'stall-coin') : h('span', 'stall-coin', fallback));

/** One cost: icon and number, red when she has less. */
function amount(img: HTMLElement, n: number, have: number, title: string): HTMLElement {
  const el = h('span', `cstall-amount${have < n ? ' short' : ''}`, undefined, [img, h('span', '', String(n))]);
  el.title = title;
  return el;
}

/** What a piece costs, in icons: coins, then materials, then dust. */
export function costIcons(c: StallCost, have: StallHave): HTMLElement[] {
  return [
    ...(c.coins ? [amount(icon('stallCoin', '🪙'), c.coins, have.coins, 'monetine')] : []),
    ...MATERIALS.filter((m) => c.mats[m]).map((m) => amount(icon(MAT_ICON[m], '•'), c.mats[m]!, have.mats[m] ?? 0, MATERIAL_WORDS[m][1])),
    ...(c.dust ? [amount(icon('item-polvere', '✦'), c.dust, have.dust, 'pizzichi di polvere magica')] : []),
  ];
}

const affordable = (c: StallCost | null, have: StallHave) => !c || ((c.coins ?? 0) <= have.coins && c.dust <= have.dust && MATERIALS.every((m) => (c.mats[m] ?? 0) <= (have.mats[m] ?? 0)));

export function colonyStall(hud: HTMLElement, modals: ModalStack, o: ColonyStallOptions): Promise<number | null> {
  return new Promise((resolve) => {
    const pieces = o.shelves.flatMap((s) => s.pieces);
    let sel = Math.max(0, Math.min(o.start ?? 0, pieces.length - 1));
    const slots = pieces.map((p, i) => {
      const b = h('button', `ware-slot${p.done || !affordable(p.cost, o.have) ? ' dear' : ''}`, undefined, [
        h('span', 'ware-thing', undefined, [pic(p.image)]),
        ...(p.done ? [h('span', 'cstall-done', p.done)] : []),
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
    let k = 0;
    const shelves = h(
      'div',
      'stall-shelves',
      undefined,
      o.shelves.map((s) => {
        const row = s.pieces.map(() => slots[k++]!);
        return h('div', 'stall-shelf', undefined, [h('div', 'stall-shelf-title', s.title), h('div', 'stall-row', undefined, row), plank()]);
      }),
    );
    // what she has, under the face: every material, the dust, the coins when they matter
    const stock = h('div', 'cstall-stock', undefined, [
      ...MATERIALS.map((m) => h('span', 'cstall-amount', undefined, [icon(MAT_ICON[m], '•'), h('span', '', String(o.have.mats[m] ?? 0))])),
      h('span', 'cstall-amount', undefined, [icon('item-polvere', '✦'), h('span', '', String(o.have.dust))]),
      ...(pieces.some((p) => p.cost?.coins) ? [h('span', 'cstall-amount', undefined, [icon('stallCoin', '🪙'), h('span', '', String(o.have.coins))])] : []),
    ]);
    const name = h('div', 'stall-name');
    const note = h('div', 'stall-note');
    const price = h('div', 'stall-price');
    const panel = h('div', 'panel stall cstall', undefined, [
      h('div', 'stall-inside', undefined, [
        h('div', 'stall-side', undefined, [h('div', 'stall-sign', o.sign), pic(o.face, 'cstall-face'), stock]),
        h('div', 'stall-main', undefined, [shelves, h('div', 'stall-card', undefined, [name, note, price])]),
      ]),
      h('div', 'panel-hint', o.hint),
    ]);
    const veil = h('div', 'veil', undefined, [panel]);
    hud.append(veil);

    const render = () => {
      slots.forEach((b, i) => b.classList.toggle('selected', i === sel));
      const p = pieces[sel];
      if (!p) return;
      name.textContent = p.name;
      note.textContent = p.note;
      price.replaceChildren(...(p.cost ? costIcons(p.cost, o.have) : []));
      (slots[sel]?.closest('.stall-shelf') ?? slots[sel])?.scrollIntoView({ block: 'nearest' });
    };
    render();

    /** up/down: the nearest piece on the row above/below (by position on screen, the rows wrap) */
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
      onKey(key) {
        const before = sel;
        if (key === 'left') sel = (sel + slots.length - 1) % slots.length;
        else if (key === 'right') sel = (sel + 1) % slots.length;
        else if (key === 'up') sel = vertical(-1);
        else if (key === 'down') sel = vertical(1);
        else if (key === 'a') return close(sel);
        else if (key === 'b' || key === 'start') return close(null);
        if (sel !== before) sfx.move();
        render();
      },
    };
    modals.push(modal);
  });
}

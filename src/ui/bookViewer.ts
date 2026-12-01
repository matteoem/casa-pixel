import { spriteUrl } from '../art/sprites';
import { sfx } from '../audio/sfx';
import { ALL_RECIPES, INGREDIENTS } from '../content/cookbook';
import { booksView, freshPieces, markSeen, PIECES_PER_PAGE, type BookId } from '../core/books';
import { logEvent } from '../game/log';
import { store } from '../game/store';
import { h, type Modal, type ModalStack } from './modal';

/** A torn edge: a zig-zag line down the strip (x in %, alternating in and out). */
function zigzag(x: number, down: boolean, teeth = 7): string[] {
  const pts: string[] = [];
  for (let i = 0; i <= teeth; i++) {
    const y = (i / teeth) * 100;
    pts.push(`${x + (i % 2 ? 9 : -9)}% ${down ? y : 100 - y}%`);
  }
  return pts;
}

/** The clip-path of piece n of a page cut in strips: straight on the page's edges, torn where they meet. */
function stripClip(n: number, of: number): string {
  const right = n === of - 1 ? ['100% 0%', '100% 100%'] : zigzag(100, true);
  const left = n === 0 ? ['0% 100%', '0% 0%'] : zigzag(0, false);
  return `polygon(${[...right, ...left].join(', ')})`;
}

/**
 * A recipe book, open: one page at a time (◀ ▶ to leaf through, B to close). A page still being
 * found is grey paper torn in three: each piece she has shows its part of the dish, the new ones
 * fill with a little shine (once). A full page is the recipe: the dish, its name, what goes in it.
 */
export function openBook(hud: HTMLElement, modals: ModalStack, id: BookId): Promise<void> {
  const book = booksView(store.state).find((b) => b.id === id);
  if (!book) return Promise.resolve();
  logEvent('book', id);
  const fresh = new Set(freshPieces(store.state, id));
  store.set(markSeen(store.state, id));
  return new Promise((resolve) => {
    let page = Math.max(0, book.pages.findIndex((p) => !p.open));
    if (book.complete) page = 0;
    const body = h('div', 'book-page');
    const counter = h('span', 'book-counter');
    const prev = h('button', 'book-nav', '◀');
    const next = h('button', 'book-nav', '▶');
    const panel = h('div', 'book-open', undefined, [
      h('div', 'book-head', undefined, [Object.assign(h('img', 'book-head-cover'), { src: spriteUrl('ui', `book-${id}`), alt: '' }), h('span', 'book-title', book.title)]),
      body,
      h('div', 'book-foot', undefined, [prev, counter, next]),
      h('div', 'panel-hint', '◀ ▶ sfoglia · B chiudi'),
    ]);
    const veil = h('div', 'veil veil-book', undefined, [panel]);
    hud.append(veil);
    sfx.page();

    const render = () => {
      const p = book.pages[page];
      if (!p) return;
      const recipe = ALL_RECIPES.find((r) => r.id === p.recipe);
      counter.textContent = `Pagina ${page + 1} di ${book.pages.length}`;
      prev.disabled = page === 0;
      next.disabled = page === book.pages.length - 1;
      body.replaceChildren();
      if (p.open && recipe) {
        body.className = 'book-page whole';
        body.append(
          Object.assign(h('img', 'book-dish'), { src: spriteUrl('dishes', recipe.id), alt: '' }),
          h('div', 'book-recipe', undefined, [
            h('div', 'book-recipe-title', recipe.title),
            h('div', 'book-recipe-sub', recipe.ingredients.map((i) => INGREDIENTS[i]?.name ?? i).join(' · ')),
            h('div', 'book-recipe-sub', 'Si cucina ai fornelli.'),
          ]),
        );
        return;
      }
      body.className = 'book-page torn';
      const paper = h('div', 'torn-paper');
      for (let n = 0; n < PIECES_PER_PAGE; n++) {
        const key = `${id}:${page}:${n}`;
        const have = store.state.books.pieces.includes(key);
        const seg = h('div', `torn-seg${have ? ' have' : ''}${have && fresh.has(key) ? ' fresh' : ''}`);
        seg.style.clipPath = stripClip(n, PIECES_PER_PAGE);
        seg.style.left = `${(n * 100) / PIECES_PER_PAGE}%`;
        if (have) {
          seg.style.backgroundImage = `url(${spriteUrl('dishes', p.recipe)})`;
          seg.style.backgroundSize = `${PIECES_PER_PAGE * 100}% 100%`;
          seg.style.backgroundPosition = `${(n / (PIECES_PER_PAGE - 1)) * 100}% 50%`;
        }
        paper.append(seg);
      }
      body.append(paper, h('div', 'book-recipe', undefined, [h('div', 'book-recipe-title', '???'), h('div', 'book-recipe-sub', `${p.have}/${PIECES_PER_PAGE} pezzi · si pescano al lago`)]));
    };
    const turn = (d: number) => {
      const to = Math.max(0, Math.min(book.pages.length - 1, page + d));
      if (to === page) return;
      page = to;
      sfx.page();
      render();
    };
    const close = () => {
      modals.remove(modal);
      panel.classList.add('closing');
      window.setTimeout(() => {
        veil.remove();
        resolve();
      }, 180);
    };
    const modal: Modal = {
      onKey(k) {
        if (k === 'left') turn(-1);
        else if (k === 'right') turn(1);
        else if (k === 'b' || k === 'start') close();
      },
    };
    prev.onclick = (e) => {
      e.stopPropagation();
      turn(-1);
    };
    next.onclick = (e) => {
      e.stopPropagation();
      turn(1);
    };
    veil.onclick = (e) => {
      if (e.target === veil) close();
    };
    modals.push(modal);
    render();
  });
}

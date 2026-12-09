import { hasSprite, spriteUrl } from '../art/sprites';
import { sfx } from '../audio/sfx';
import { content, type PhotoBall } from '../content/bundle';
import { bendChain, CHAIN_LENGTH, inBox, ornamentOf, ornamentSprite, place, placedOf, takeOff, type Ornament, type Point } from '../core/ornaments';
import { logEvent } from '../game/log';
import { store } from '../game/store';
import { h, type Modal, type ModalStack } from './modal';
import { choose, think } from './overlays';
import { DEV_TOOLS } from '../devTools';

/**
 * The tree, big: the hooks on it, the box of ornaments not hung yet below. Tap an ornament in the
 * box and then a hook (or with the pad: A on an empty hook, pick from the box, A again). A hung
 * ornament can be moved or taken off; a photo ball shows its memory.
 */

/** The photo ball of the sealed content, if this device has it. */
export const photoBall = (id: string): PhotoBall | undefined => content().ornaments?.find((p) => `foto:${p.id}` === id);
/** The ids of the photo balls in the sealed content, in their order. */
export const photoIds = (): string[] => (content().ornaments ?? []).map((p) => p.id);

/** An ornament as a picture: its sprite, the photo in a golden ring, or a coloured ball until the sprite. */
export function ornamentEl(o: Ornament, cls = ''): HTMLElement {
  const el = h('span', `orn orn-${o.kind} aura-${o.rarity}${cls ? ` ${cls}` : ''}`);
  el.style.setProperty('--c', o.color);
  const photo = o.photo ? photoBall(o.id) : undefined;
  const name = ornamentSprite(o.id).slice(4);
  if (photo) el.append(Object.assign(h('img', 'orn-photo'), { src: photo.src, alt: '' }));
  else if (o.photo) el.append(h('span', 'orn-dot orn-photo-empty'));
  else if (hasSprite('furniture', name)) el.append(Object.assign(h('img', 'orn-pic'), { src: spriteUrl('furniture', name), alt: '' }));
  else el.append(h('span', 'orn-dot'));
  return el;
}

/** An ornament as one image (the big show of the unbox): photo, sprite, or a drawn ball. */
export function ornamentImage(o: Ornament): string {
  const photo = o.photo ? photoBall(o.id) : undefined;
  if (photo) return photo.src;
  const name = ornamentSprite(o.id).slice(4);
  if (hasSprite('furniture', name)) return spriteUrl('furniture', name);
  const c = document.createElement('canvas');
  c.width = c.height = 12;
  const g = c.getContext('2d')!;
  g.fillStyle = '#3e2016';
  g.beginPath();
  g.arc(6, 7, 5, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = o.color;
  g.beginPath();
  g.arc(6, 7, 4, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#e8b93a';
  g.fillRect(5, 1, 2, 2);
  return c.toDataURL();
}

/** Its name as she reads it: a photo ball says who sent it. */
export function ornamentName(o: Ornament): string {
  const from = o.photo ? photoBall(o.id)?.from : undefined;
  return from ? `Un ricordo da ${from}` : o.name;
}

const RARITY: Record<Ornament['rarity'], string> = { comune: 'Comune', rara: 'Rara ✦', epica: 'Epica ✦✦', leggendaria: 'Leggendaria ✦✦✦' };
export const rarityLabel = (o: Ornament): string => RARITY[o.rarity];


/** A memory: the photo, who sent it, and its story if there is one. */
export function showMemory(hud: HTMLElement, modals: ModalStack, id: string): Promise<void> {
  const p = photoBall(id);
  if (!p) return think(hud, modals, ['Un ricordo speciale.', 'Si vede con la parola segreta.']);
  logEvent('memory', id);
  return new Promise((resolve) => {
    const parts: HTMLElement[] = [Object.assign(h('img', 'viewer-img memory-img'), { src: p.big, alt: '' }), h('div', 'viewer-title', `da parte di ${p.from}`)];
    if (p.story) parts.push(h('div', 'viewer-caption memory-story', p.story));
    const veil = h('div', 'veil veil-viewer', undefined, [h('div', 'viewer memory', undefined, parts)]);
    hud.append(veil);
    sfx.sparkle();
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

/** The big tree's picture: 64 x 96 game pixels; ornaments keep the same pixel size on it. */
const TREE_W = 64;
const TREE_H = 96;

/** The branches: where the picture is not transparent (read once from the sprite). */
let treeMask: { data: Uint8ClampedArray; w: number; h: number } | null = null;
function loadMask(src: string): void {
  if (treeMask) return;
  const img = new Image();
  img.onload = () => {
    const c = document.createElement('canvas');
    c.width = img.naturalWidth;
    c.height = img.naturalHeight;
    const g = c.getContext('2d') as CanvasRenderingContext2D;
    g.drawImage(img, 0, 0);
    treeMask = { data: g.getImageData(0, 0, c.width, c.height).data, w: c.width, h: c.height };
  };
  img.src = src;
}
/** On the branches? (the basket is not a branch: the last rows are left out) */
export function onBranches(x: number, y: number): boolean {
  if (y > 0.86) return false;
  if (!treeMask) return x > 0.1 && x < 0.9 && y > 0.05;
  const px = Math.floor(x * treeMask.w);
  const py = Math.floor(y * treeMask.h);
  if (px < 0 || py < 0 || px >= treeMask.w || py >= treeMask.h) return false;
  return (treeMask.data[(py * treeMask.w + px) * 4 + 3] ?? 0) > 0;
}

/** How wide an ornament is on the tree (its sprite's pixels, in widths of the tree). */
function widthOf(o: Ornament): number {
  if (o.photo) return 12 / TREE_W;
  const name = ornamentSprite(o.id).slice(4);
  if (!hasSprite('furniture', name)) return 10 / TREE_W;
  const size = spriteSize(name);
  return (size?.w ?? 12) / TREE_W;
}
const sizes = new Map<string, { w: number; h: number }>();
function spriteSize(name: string): { w: number; h: number } | undefined {
  if (!sizes.has(name)) {
    const img = new Image();
    img.onload = () => sizes.set(name, { w: img.naturalWidth, h: img.naturalHeight });
    img.src = spriteUrl('furniture', name);
  }
  return sizes.get(name);
}

const STEP = { x: 0.025, y: 0.018 };
const near = (a: Point, b: Point, r: number) => Math.hypot(a[0] - b[0], (a[1] - b[1]) * (TREE_H / TREE_W)) < r;

export function openTree(hud: HTMLElement, modals: ModalStack): Promise<void> {
  logEvent('tree', 'open');
  // development: ?albero also puts the photo balls in the box (they are known only once the content is open)
  if (DEV_TOOLS && new URLSearchParams(window.location.search).has('albero')) {
    const missing = photoIds().map((id) => `foto:${id}`).filter((id) => !store.state.tree.owned.includes(id));
    if (missing.length) store.set({ ...store.state, tree: { ...store.state.tree, owned: [...store.state.tree.owned, ...missing] } });
  }
  const treeSrc = spriteUrl('furniture', 'decoTreeBig');
  loadMask(treeSrc);
  for (const o of inBox(store.state).map(ornamentOf)) if (o && !o.photo) spriteSize(ornamentSprite(o.id).slice(4));
  return new Promise((resolve) => {
    /** the pad's cursor on the tree */
    let cursor: Point = [0.5, 0.5];
    /** the ornament in her hand (from the box, or taken from the tree to move it) */
    let hand: string | null = null;
    /** a link of a garland held with the pad */
    let grab: { id: string; i: number } | null = null;
    /** the pad is choosing in the box */
    let boxMode = false;
    let boxSel = 0;
    let busy = false;
    /** a finger dragging something: the state shown meanwhile (saved when it lifts) */
    let preview: typeof store.state | null = null;

    const tree = h('div', 'tree-art');
    const treeImg = Object.assign(h('img', 'tree-img'), { src: treeSrc, alt: '', draggable: false });
    const box = h('div', 'tree-box');
    const hint = h('div', 'panel-hint tree-hint');
    const title = h('div', 'panel-title tree-title', "L'albero");
    const stage = h('div', 'tree-stage', undefined, [tree, h('div', 'tree-side', undefined, [title, box, hint])]);
    const veil = h('div', 'veil veil-solid veil-tree', undefined, [stage]);
    // what opens over the tree (menus, a memory, a thought) goes above it
    document.body.classList.add('tree-open');
    hud.append(veil);

    const at = (ev: { clientX: number; clientY: number }): Point => {
      const r = tree.getBoundingClientRect();
      return [(ev.clientX - r.left) / r.width, (ev.clientY - r.top) / r.height];
    };
    const pos = (el: HTMLElement, [x, y]: Point) => {
      el.style.left = `${x * 100}%`;
      el.style.top = `${y * 100}%`;
    };
    const boxItems = (): Ornament[] => inBox(store.state).map(ornamentOf).filter((o): o is Ornament => o !== null);

    const say = async (lines: string[]) => {
      busy = true;
      await think(hud, modals, lines);
      busy = false;
      render();
    };

    /** Puts what is in her hand (or `id`) at a point of the tree. */
    const drop = (id: string, p: Point): boolean => {
      const next = place(store.state, id, p[0], p[1], onBranches);
      if (!next) {
        sfx.cancel();
        void say(['Mettila sui rami!']);
        return false;
      }
      store.set(next);
      logEvent('tree', `place ${id}`);
      sfx.confirm();
      hand = null;
      // the first garland: it can be bent (otherwise she may never find out)
      if (CHAIN_LENGTH[id] && !store.state.tipsSeen.includes('albero-catena')) {
        store.set({ ...store.state, tipsSeen: [...store.state.tipsSeen, 'albero-catena'] });
        void say(["Trascina le lampadine una per una per piegare il filo intorno all'albero!", 'Con la croce: A sopra una lampadina per prenderla, poi le frecce.']);
      }
      return true;
    };

    /** A tap on an ornament on the tree (or A over it): what to do with it. */
    const menu = async (id: string) => {
      const o = ornamentOf(id);
      if (!o) return;
      const opts = [...(o.photo ? ['Guarda il ricordo'] : []), 'Sposta', 'Rimetti nella scatola'];
      busy = true;
      const pick = await choose(hud, modals, `${ornamentName(o)} · ${rarityLabel(o)}`, opts);
      busy = false;
      const what = pick === null ? null : opts[pick];
      if (what === 'Guarda il ricordo') {
        busy = true;
        await showMemory(hud, modals, id);
        busy = false;
      } else if (what === 'Sposta') {
        hand = id;
        const it = placedOf(store.state, id);
        if (it) cursor = [it.x, it.y];
      } else if (what === 'Rimetti nella scatola') {
        store.set(takeOff(store.state, id));
        logEvent('tree', `off ${id}`);
        sfx.page();
      }
      render();
    };

    /** Something on the tree follows the finger; tap (no move) = its menu. */
    const draggable = (el: HTMLElement, id: string, link: number | null) => {
      el.onpointerdown = (e) => {
        if (busy || boxMode || grab) return;
        e.preventDefault();
        e.stopPropagation();
        if (hand) {
          // something in her hand goes here, even over another ornament
          drop(hand, at(e));
          return render();
        }
        el.setPointerCapture(e.pointerId);
        const start = at(e);
        let moved = false;
        el.onpointermove = (ev) => {
          const p = at(ev);
          if (!moved && near(p, start, 0.02)) return;
          moved = true;
          // only positions change while the finger moves: redrawing would take the thing from under it
          if (link === null) return pos(el, p);
          preview = bendChain(preview ?? store.state, id, link, p[0], p[1]);
          const chain = placedOf(preview, id)?.chain ?? [];
          tree.querySelector(`.wire-${id} polyline`)?.setAttribute('points', chain.map(([x, y]) => `${x * 100},${y * 100}`).join(' '));
          tree.querySelectorAll<HTMLElement>(`.link-${id}`).forEach((b, j) => chain[j] && pos(b, chain[j]));
        };
        el.onpointerup = (ev) => {
          el.onpointermove = null;
          el.onpointerup = null;
          const shown = preview;
          preview = null;
          if (!moved) return void menu(id);
          if (link !== null && shown) {
            store.set(shown);
            logEvent('tree', `bend ${id}`);
          } else drop(id, at(ev));
          render();
        };
      };
      el.onclick = (e) => e.stopPropagation();
    };

    /** The tree and what is on it. */
    const drawTree = () => {
      const s = store.state;
      tree.replaceChildren(treeImg);
      for (const it of s.tree.placed) {
        const o = ornamentOf(it.id);
        if (!o) continue;
        if (it.chain) {
          // a garland: the wire and its links (bulbs, or gold beads), each one can be dragged
          const NS = 'http://www.w3.org/2000/svg';
          const svg = document.createElementNS(NS, 'svg');
          svg.setAttribute('class', `tree-wire wire-${o.id}`);
          svg.setAttribute('viewBox', '0 0 100 100');
          svg.setAttribute('preserveAspectRatio', 'none');
          const line = document.createElementNS(NS, 'polyline');
          line.setAttribute('points', it.chain.map(([x, y]) => `${x * 100},${y * 100}`).join(' '));
          svg.append(line);
          tree.append(svg);
          it.chain.forEach((p, i) => {
            const held = grab?.id === it.id && grab.i === i;
            const b = h('button', `tree-link link-${o.id} d${i % 3}${held ? ' held' : ''}`);
            pos(b, p);
            draggable(b, it.id, i);
            tree.append(b);
          });
          continue;
        }
        const el = h('button', `tree-orn${hand === it.id ? ' lifted' : ''}`, undefined, [ornamentEl(o)]);
        el.style.width = `${widthOf(o) * 100}%`;
        pos(el, [it.x, it.y]);
        draggable(el, it.id, null);
        tree.append(el);
      }
      // the pad's cursor (with the ornament in her hand, see-through)
      const ring = h('span', `tree-cursor${hand ? ' holding' : ''}`);
      const held = hand ? ornamentOf(hand) : null;
      if (held && !held.photo && !CHAIN_LENGTH[held.id]) {
        const ghost = ornamentEl(held, 'ghost');
        ghost.style.width = `${(widthOf(held) / 0.06) * 100}%`;
        ring.append(ghost);
      }
      pos(ring, cursor);
      tree.append(ring);
    };

    const render = () => {
      drawTree();
      const items = boxItems();
      boxSel = Math.min(boxSel, Math.max(0, items.length - 1));
      box.replaceChildren(
        ...(items.length
          ? items.map((o, i) => {
              const b = h('button', `tree-box-item${hand === o.id ? ' carried' : ''}${boxMode && i === boxSel ? ' selected' : ''}`, undefined, [ornamentEl(o)]);
              b.title = ornamentName(o);
              b.onclick = (e) => {
                e.stopPropagation();
                hand = hand === o.id ? null : o.id;
                boxMode = false;
                sfx.blip();
                render();
              };
              return b;
            })
          : [h('div', 'tree-box-empty', "La scatola è vuota: le decorazioni nuove arrivano con le stelline dell'Avvento.")]),
      );
      const inHand = hand ? ornamentOf(hand) : null;
      const shown = boxMode ? items[boxSel] : inHand;
      title.textContent = shown ? `${ornamentName(shown)} · ${rarityLabel(shown)}` : "L'albero";
      hint.textContent = grab
        ? 'Frecce: sposta · A lascia'
        : boxMode
          ? '◀ ▶ scegli · A prendi · B indietro'
          : inHand
            ? 'Tocca l\'albero dove la vuoi · B annulla'
            : 'Prendi una decorazione e tocca l\'albero · trascina per spostare · B esci';
    };

    // a tap on the tree (not on an ornament): what is in her hand goes there
    tree.onpointerdown = (e) => {
      if (busy || !hand || boxMode) return;
      e.preventDefault();
      cursor = at(e);
      drop(hand, cursor);
      render();
    };
    // with a mouse the cursor follows (the ghost shows where it will land)
    tree.onpointermove = (e) => {
      if (!hand || e.pointerType !== 'mouse') return;
      cursor = at(e);
      const ring = tree.querySelector<HTMLElement>('.tree-cursor');
      if (ring) pos(ring, cursor);
    };

    /** A with the pad: drop, take a link, open the menu of what is under the cursor, or the box. */
    const press = () => {
      if (grab) {
        grab = null;
        logEvent('tree', 'bend');
        return render();
      }
      if (hand) {
        drop(hand, cursor);
        return render();
      }
      const placed = store.state.tree.placed;
      for (let k = placed.length - 1; k >= 0; k--) {
        const it = placed[k]!;
        const i = it.chain?.findIndex((p) => near(p, cursor, 0.04)) ?? -1;
        if (i >= 0) {
          grab = { id: it.id, i };
          cursor = it.chain![i]!;
          sfx.blip();
          return render();
        }
      }
      const under = [...placed].reverse().find((it) => !it.chain && near([it.x, it.y], cursor, 0.07));
      if (under) return void menu(under.id);
      if (boxItems().length) {
        boxMode = true;
        boxSel = 0;
        sfx.blip();
        return render();
      }
      sfx.cancel();
      void say(["La scatola è vuota: le decorazioni arrivano con le stelline dell'Avvento."]);
    };

    const close = () => {
      modals.remove(modal);
      veil.remove();
      document.body.classList.remove('tree-open');
      logEvent('tree', 'close');
      resolve();
    };

    const modal: Modal = {
      onKey(k) {
        if (busy) return;
        if (boxMode) {
          const n = boxItems().length;
          if (k === 'left' || k === 'up') boxSel = (boxSel + n - 1) % Math.max(1, n);
          else if (k === 'right' || k === 'down') boxSel = (boxSel + 1) % Math.max(1, n);
          else if (k === 'a') {
            hand = boxItems()[boxSel]?.id ?? null;
            boxMode = false;
          } else boxMode = false;
          sfx.blip();
          return render();
        }
        if (k === 'a') return press();
        if (k === 'b' || k === 'start') {
          if (grab || hand) {
            grab = null;
            hand = null;
            return render();
          }
          return close();
        }
        const [dx, dy] = ({ up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] } as const)[k];
        cursor = [Math.min(1, Math.max(0, cursor[0] + dx * STEP.x)), Math.min(1, Math.max(0, cursor[1] + dy * STEP.y))];
        if (grab) store.set(bendChain(store.state, grab.id, grab.i, cursor[0], cursor[1]));
        render();
      },
    };
    modals.push(modal);
    render();
  });
}

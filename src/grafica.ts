/**
 * Graphics cockpit (dev only, /grafica.html): every sprite of the game as it is, grouped the way
 * one thinks of them (the fish by hall of the museum, the insects by family, the furniture by the
 * room where it stands...), on a background of choice to judge the outlines. Click one to see it
 * big and click on a defect to report it: the dev server keeps the reports in
 * reference/grafica/segnalazioni.json (tools/grafica-plugin.mjs). A report goes aperta -> risolta
 * (fixed by Claude) -> chiusa (checked by the developer, before and after side by side).
 */
import { FURNITURE } from './art/furniture';
import { gridSize, paint, type Grid } from './art/grid';
import { FURNITURE_SHOP } from './core/catalog';
import { FISH_SPECIES } from './content/fish';
import { ALL_INSECTS } from './content/insects';
import { HALLS } from './content/museum';
import { ROOMS } from './world/rooms';

// ---- the files -------------------------------------------------------------------------------

const URLS = import.meta.glob('./assets/sprites/**/*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const FILES = new Map(Object.entries(URLS).map(([k, url]) => [k.replace('./assets/sprites/', ''), url]));
const used = new Set<string>();

interface Img {
  /** what a report refers to: "insects/peaBeetle.png" or "code:<key>" */
  readonly key: string;
  readonly label: string;
  readonly url?: string;
  readonly grid?: Grid;
}
interface Card {
  readonly title: string;
  readonly id: string;
  readonly imgs: Img[];
}
interface Sub {
  readonly title: string;
  readonly cards: Card[];
}
interface Section {
  readonly title: string;
  readonly subs: Sub[];
}

function label(rel: string, base: string): string {
  const name = rel.split('/').pop()!.replace('.png', '');
  if (name === base) return '';
  return name.slice(base.length).replace(/^[-@]/, '');
}

/** The files of one drawing: "<base>.png", its poses "<base>-2.png" and views "<base>@back.png". */
function variants(folder: string, base: string, caption = ''): Img[] {
  const out: Img[] = [];
  for (const [rel, url] of FILES) {
    if (used.has(rel) || !rel.startsWith(`${folder}/`)) continue;
    const name = rel.slice(folder.length + 1).replace('.png', '');
    if (name === base || name.startsWith(`${base}@`) || new RegExp(`^${base}-\\d+$`).test(name)) {
      used.add(rel);
      const l = label(rel, base);
      out.push({ key: rel, url, label: [caption, l].filter(Boolean).join(' ') });
    }
  }
  return out.sort((a, b) => a.key.length - b.key.length || a.key.localeCompare(b.key));
}

// ---- the sections ----------------------------------------------------------------------------

const sections: Section[] = [];
const FISH_NAME = new Map(FISH_SPECIES.map((f) => [f.id, f.name]));
const INSECT_NAME = new Map(ALL_INSECTS.map((i) => [i.id, i.name]));

// animals: the fish by hall, the insects by family (the museum's own order)
{
  const fish: Sub[] = [];
  const bugs: Sub[] = [];
  for (const hall of HALLS) {
    const cards: Card[] = [];
    for (const id of hall.members) {
      const imgs =
        hall.wing === 'fish'
          ? [...variants('museum', id, 'museo'), ...variants('fish', id, 'Bestiario')]
          : [...variants('insects', id, 'museo'), ...variants('field', id, 'lago')];
      if (imgs.length) cards.push({ title: (hall.wing === 'fish' ? FISH_NAME : INSECT_NAME).get(id) ?? id, id, imgs });
    }
    (hall.wing === 'fish' ? fish : bugs).push({ title: hall.name, cards });
  }
  const only = FISH_SPECIES.filter((f) => !HALLS.some((h) => h.members.includes(f.id)))
    .map((f) => ({ title: f.name, id: f.id, imgs: variants('fish', f.id, 'Bestiario') }))
    .filter((c) => c.imgs.length);
  if (only.length) fish.push({ title: 'Solo nel Bestiario', cards: only });
  sections.push({ title: 'Pesci', subs: fish }, { title: 'Insetti', subs: bugs });
}

// furniture: by the room where it stands, then the shop, then the rest
{
  const subs: Sub[] = [];
  const seen = new Set<string>();
  const cardFor = (sprite: string, title?: string): Card | null => {
    if (seen.has(sprite)) return null;
    seen.add(sprite);
    if (sprite.startsWith('gen:')) {
      const name = sprite.slice(4);
      const imgs = variants('furniture', name);
      return imgs.length ? { title: title ?? name, id: name, imgs } : null;
    }
    const grid = (FURNITURE as Record<string, Grid>)[sprite];
    return grid ? { title: title ?? sprite, id: sprite, imgs: [{ key: `code:${sprite}`, label: 'codice', grid }] } : null;
  };
  for (const room of Object.values(ROOMS)) {
    if (!room) continue;
    const cards = room.placements.map((p) => cardFor(p.sprite)).filter((c): c is Card => !!c);
    if (cards.length) subs.push({ title: room.name, cards });
  }
  const shop = FURNITURE_SHOP.map((e) => cardFor(e.sprite, e.name)).filter((c): c is Card => !!c);
  if (shop.length) subs.push({ title: 'Negozio', cards: shop });
  const rest = new Map<string, Card[]>();
  const bucket = (name: string): string =>
    /^(orn|xmas|deco|gift|fairy|tree|page)/.test(name) ? 'Natale' : /^(t[A-Z]|trophy)/.test(name) ? 'Trofei' : 'Altro';
  for (const rel of [...FILES.keys()].filter((r) => r.startsWith('furniture/') && !used.has(r)).sort()) {
    if (used.has(rel)) continue;
    const base = rel.slice('furniture/'.length).replace('.png', '').replace(/(@.*|-\d+)$/, '');
    const c = cardFor(`gen:${base}`);
    if (c) rest.set(bucket(base), [...(rest.get(bucket(base)) ?? []), c]);
  }
  for (const t of ['Natale', 'Trofei', 'Altro']) if (rest.get(t)?.length) subs.push({ title: t, cards: rest.get(t)! });
  const code = Object.keys(FURNITURE)
    .map((k) => cardFor(k))
    .filter((c): c is Card => !!c);
  if (code.length) subs.push({ title: 'Disegnati dal codice, non in nessuna stanza', cards: code });
  sections.push({ title: 'Mobili', subs });
}

/** A folder as one group of cards, split by a rule on the file name. */
function folderSubs(folder: string, split: (name: string) => string, order: string[]): Sub[] {
  const groups = new Map<string, Card[]>();
  for (const rel of [...FILES.keys()].filter((r) => r.startsWith(`${folder}/`)).sort()) {
    if (used.has(rel)) continue;
    const base = rel.slice(folder.length + 1).replace('.png', '').replace(/(@.*|-\d+)$/, '');
    const imgs = variants(folder, base);
    if (!imgs.length) continue;
    const g = split(base);
    groups.set(g, [...(groups.get(g) ?? []), { title: base, id: base, imgs }]);
  }
  return [...groups.entries()].sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0])).map(([title, cards]) => ({ title, cards }));
}

sections.push({
  title: 'Cucina',
  subs: [
    ...folderSubs('dishes', () => 'Piatti', []),
    ...folderSubs('stages', () => 'Piatti a metà', []),
    ...folderSubs('ingredients', () => 'Ingredienti', []),
    ...folderSubs('pieces', () => 'Pezzi sopra i piatti', []),
  ],
});
const UI_ORDER = ['Icone delle app', 'Ritratti', 'Libri', 'Bestiario e insetti', 'Oggetti'];
sections.push({
  title: 'Interfaccia',
  subs: [
    ...folderSubs(
      'ui',
      (n) => (n.startsWith('app-') ? 'Icone delle app' : n.startsWith('portrait') ? 'Ritratti' : /^book/.test(n) ? 'Libri' : /^(fish-|insect-|tab-|dust|item-|net|museum)/.test(n) ? 'Bestiario e insetti' : 'Oggetti'),
      UI_ORDER,
    ),
    ...folderSubs('emotes', () => 'Fumetti', []),
  ],
});
// whatever no section took: nothing is left out
{
  const folders = [...new Set([...FILES.keys()].filter((r) => !used.has(r)).map((r) => r.split('/')[0]!))];
  const subs = folders.flatMap((f) => folderSubs(f, () => f, []));
  if (subs.length) sections.push({ title: 'Altro', subs });
}

// ---- pixels and the hole count ---------------------------------------------------------------

interface Drawn {
  readonly canvas: HTMLCanvasElement;
  readonly holes: number;
}
const drawn = new Map<string, Drawn>();

/** Transparent pixels squeezed between opaque ones (tools/sprite_holes.py): a broken outline. */
function holes(ctx: CanvasRenderingContext2D, w: number, h: number): number {
  const d = ctx.getImageData(0, 0, w, h).data;
  const op = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3]! > 127;
  let n = 0;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (op(x, y)) continue;
      const u = op(x, y - 1), dn = op(x, y + 1), l = op(x - 1, y), r = op(x + 1, y);
      if ((u && dn) || (l && r) || +u + +dn + +l + +r >= 3) n++;
    }
  return n;
}

async function draw(img: Img, fresh = false): Promise<Drawn> {
  const c = document.createElement('canvas');
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  if (img.grid) {
    const { width, height } = gridSize(img.grid);
    c.width = width;
    c.height = height;
    paint(ctx, img.grid);
  } else {
    const im = new Image();
    im.src = fresh ? `${img.url}?t=${Date.now()}` : img.url!;
    await im.decode().catch(() => undefined);
    c.width = im.naturalWidth || 1;
    c.height = im.naturalHeight || 1;
    ctx.drawImage(im, 0, 0);
  }
  return { canvas: c, holes: holes(ctx, c.width, c.height) };
}

// ---- reports ---------------------------------------------------------------------------------

type State = 'aperta' | 'risolta' | 'chiusa';
interface Flag {
  readonly id: string;
  readonly sprite: string;
  readonly x: number;
  readonly y: number;
  readonly note: string;
  readonly state: State;
  readonly at: string;
}
let flags: Flag[] = [];
async function loadFlags(): Promise<void> {
  flags = ((await (await fetch('/__grafica')).json()) as { flags: Flag[] }).flags;
}
const flagsOf = (key: string) => flags.filter((f) => f.sprite === key);
const SUSPECT = 5;

// ---- the page --------------------------------------------------------------------------------

const prefs = JSON.parse(localStorage.getItem('grafica:prefs') ?? '{}') as { bg?: string; zoom?: number; filter?: string };
let zoom = prefs.zoom ?? 3;
let filter = prefs.filter ?? 'tutti';
const BGS: Record<string, string> = {
  scacchi: 'repeating-conic-gradient(#cfcfcf 0% 25%, #f2f2f2 0% 50%) 0 0 / 16px 16px',
  chiaro: '#ececec',
  scuro: '#202020',
  erba: '#6aa84f',
  magenta: '#ff00ff',
};
const savePrefs = () => localStorage.setItem('grafica:prefs', JSON.stringify({ bg: document.body.dataset.bg, zoom, filter }));

function seg(id: string, options: string[], current: string, pick: (v: string) => void): void {
  const box = document.getElementById(id)!;
  box.replaceChildren();
  for (const o of options) {
    const b = document.createElement('button');
    b.textContent = o;
    b.className = o === current ? 'on' : '';
    b.onclick = () => {
      pick(o);
      seg(id, options, o, pick);
    };
    box.append(b);
  }
}

function setBg(name: string): void {
  document.body.dataset.bg = name;
  document.documentElement.style.setProperty('--sprite-bg', BGS[name] ?? BGS.scacchi!);
}

function scaled(src: HTMLCanvasElement, z: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = src.width;
  c.height = src.height;
  c.getContext('2d')!.drawImage(src, 0, 0);
  c.className = 'px';
  c.style.width = `${src.width * z}px`;
  c.style.height = `${src.height * z}px`;
  return c;
}

const visible: Card[] = [];

function shows(card: Card, q: string): boolean {
  if (q && !`${card.title} ${card.id}`.toLowerCase().includes(q)) return false;
  if (filter === 'sospetti') return card.imgs.some((i) => (drawn.get(i.key)?.holes ?? 0) >= SUSPECT);
  if (filter === 'segnalati') return card.imgs.some((i) => flagsOf(i.key).some((f) => f.state !== 'chiusa'));
  if (filter === 'da verificare') return card.imgs.some((i) => flagsOf(i.key).some((f) => f.state === 'risolta'));
  return true;
}

function render(): void {
  const main = document.getElementById('main')!;
  const toc = document.getElementById('toc')!;
  const q = (document.getElementById('q') as HTMLInputElement).value.trim().toLowerCase();
  main.replaceChildren();
  toc.replaceChildren();
  visible.length = 0;
  sections.forEach((s, si) => {
    const sec = document.createElement('section');
    sec.id = `s${si}`;
    const h2 = document.createElement('h2');
    h2.textContent = s.title;
    sec.append(h2);
    let n = 0;
    for (const sub of s.subs) {
      const cards = sub.cards.filter((c) => shows(c, q));
      if (!cards.length) continue;
      const box = document.createElement('div');
      box.className = 'sub';
      const h3 = document.createElement('h3');
      h3.textContent = `${sub.title} · ${cards.length}`;
      const grid = document.createElement('div');
      grid.className = 'grid';
      for (const card of cards) {
        grid.append(cardEl(card));
        visible.push(card);
      }
      box.append(h3, grid);
      sec.append(box);
      n += cards.length;
    }
    if (!n) return;
    main.append(sec);
    const a = document.createElement('a');
    a.href = `#s${si}`;
    a.textContent = `${s.title} (${n})`;
    toc.append(a);
  });
  const open = flags.filter((f) => f.state === 'aperta').length;
  const check = flags.filter((f) => f.state === 'risolta').length;
  document.getElementById('count')!.textContent = `${visible.length} disegni · ${open} segnalazioni aperte · ${check} da verificare`;
}

function cardEl(card: Card): HTMLElement {
  const el = document.createElement('div');
  el.className = 'card';
  const imgs = document.createElement('div');
  imgs.className = 'imgs';
  let worst = 0;
  let open = 0;
  for (const img of card.imgs) {
    const d = drawn.get(img.key);
    if (!d) continue;
    worst = Math.max(worst, d.holes);
    open += flagsOf(img.key).filter((f) => f.state !== 'chiusa').length;
    const fig = document.createElement('figure');
    fig.append(scaled(d.canvas, zoom));
    if (img.label) {
      const cap = document.createElement('figcaption');
      cap.textContent = img.label;
      fig.append(cap);
    }
    imgs.append(fig);
  }
  const name = document.createElement('div');
  name.className = 'name';
  name.textContent = card.title;
  el.append(imgs, name);
  if (card.title !== card.id) {
    const id = document.createElement('div');
    id.className = 'id';
    id.textContent = card.id;
    el.append(id);
  }
  if (worst >= SUSPECT) {
    const b = document.createElement('span');
    b.className = 'badge';
    b.title = 'pixel trasparenti chiusi tra pixel pieni: contorno forse bucato (alcuni sono disegnati)';
    b.textContent = `◌ ${worst}`;
    el.append(b);
  }
  if (open) {
    el.classList.add('flagged');
    const b = document.createElement('span');
    b.className = 'badge flag';
    b.textContent = `⚑ ${open}`;
    el.append(b);
  }
  el.onclick = () => void openCard(card);
  return el;
}

// ---- the big view: report a defect, or retouch the pixels -------------------------------------

const modal = document.getElementById('modal') as HTMLDialogElement;
let current: { card: Card; variant: number } | null = null;
/** unsaved retouch in the open view: asked before leaving it */
let dirty = false;

type Tool = 'segnala' | 'matita' | 'gomma' | 'svuota' | 'contagocce' | 'seleziona' | 'incolla';
/** how different a colour can be and still be emptied with the rest of the patch */
const FLOOD_TOLERANCE = 28;
let tool: Tool = 'segnala';
let color: [number, number, number, number] = [58, 34, 30, 255];
/** the pixels copied with "Copia" (only the selected ones, cut to their box): kept across sprites */
let clipboard: ImageData | null = null;

let origins: Record<string, { sheet: string; box: [number, number, number, number] }> = {};
const sheets = new Map<string, Promise<HTMLImageElement>>();
function sheetImage(path: string): Promise<HTMLImageElement> {
  if (!sheets.has(path)) {
    const im = new Image();
    im.src = `/${path.split('/').map(encodeURIComponent).join('/')}`;
    sheets.set(path, im.decode().then(() => im));
  }
  return sheets.get(path)!;
}

/** The piece of the generated sheet the sprite was cut from (the small field insects: their big one). */
async function reference(key: string, height: number): Promise<HTMLElement | null> {
  const o = origins[key] ?? origins[key.replace(/^field\//, 'insects/')];
  if (!o) return null;
  const im = await sheetImage(o.sheet).catch(() => null);
  if (!im) return null;
  const [x0, y0, x1, y1] = o.box;
  const m = Math.round(Math.max(x1 - x0, y1 - y0) * 0.04);
  const w = x1 - x0 + 2 * m;
  const h = y1 - y0 + 2 * m;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  c.getContext('2d')!.drawImage(im, x0 - m, y0 - m, w, h, 0, 0, w, h);
  c.style.height = `${height}px`;
  c.style.width = `${(height * w) / h}px`;
  c.style.imageRendering = 'pixelated';
  const fig = document.createElement('figure');
  fig.style.margin = '0';
  const cap = document.createElement('figcaption');
  cap.className = 'hint';
  cap.textContent = 'dal foglio originale';
  fig.append(c, cap);
  return fig;
}

function leave(): boolean {
  if (dirty && !confirm('Hai dei ritocchi non salvati: li butto?')) return false;
  dirty = false;
  return true;
}

/**
 * `old`: the id of a report, to open the copy of the sprite taken when it was reported (an old
 * version) instead of the file: read only, to select and copy a piece of it.
 */
async function openCard(card: Card, variant = 0, old?: string): Promise<void> {
  if (!leave()) return;
  current = { card, variant };
  const img = card.imgs[variant]!;
  const d = old ? await draw({ ...img, url: `/__grafica/prima/${old}.png` }, true) : await draw(img, true);
  const W = d.canvas.width;
  const H = d.canvas.height;
  const z = Math.max(4, Math.min(16, Math.floor(Math.min(innerWidth * 0.45, 560) / Math.max(W, H))));
  const editable = !img.grid && !old;
  /** tools that work on an old version too: they only read it */
  const reading = (t: Tool) => t === 'segnala' || (!!old && t === 'seleziona');
  if (!editable && !reading(tool)) tool = old ? 'seleziona' : 'segnala';
  /** the pixels picked with "Seleziona" */
  const selected = new Uint8Array(W * H);
  let hover: { x: number; y: number } | null = null;
  // the pixels being worked on, and the undo/redo history
  const work = d.canvas.getContext('2d', { willReadFrequently: true })!;
  const past: ImageData[] = [];
  const future: ImageData[] = [];
  modal.replaceChildren();

  const head = document.createElement('div');
  head.className = 'modal-head';
  head.innerHTML = `<b></b><span class="id"></span>`;
  head.querySelector('b')!.textContent = card.title;
  head.querySelector('.id')!.textContent = `${img.key}${old ? ' · VERSIONE VECCHIA (solo per copiare)' : ''} · ${W}×${H} · ◌ ${d.holes}`;
  const close = document.createElement('button');
  close.className = 'act ghost x';
  close.textContent = 'Chiudi (Esc)';
  close.onclick = () => leave() && modal.close();
  head.append(close);

  const vars = document.createElement('div');
  vars.className = 'variants';
  card.imgs.forEach((im, i) => {
    const b = document.createElement('button');
    b.textContent = im.label || 'disegno';
    b.className = i === variant && !old ? 'on' : '';
    b.onclick = () => void openCard(card, i);
    vars.append(b);
  });
  // the old versions of this drawing: the copies taken when it was reported
  for (const f of flagsOf(img.key)) {
    if (img.grid) break;
    const b = document.createElement('button');
    b.textContent = `vecchio ${new Date(f.at).toLocaleString('it-IT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}`;
    b.title = 'Lo sprite com\'era quando è stato segnalato: per copiarne un pezzo';
    b.className = old === f.id ? 'on' : '';
    b.onclick = () => void openCard(card, variant, f.id);
    vars.append(b);
  }

  // tools
  const bar = document.createElement('div');
  bar.className = 'variants tools';
  const swatch = document.createElement('span');
  swatch.className = 'swatch';
  const paintSwatch = () => (swatch.style.background = `rgba(${color.join(',')})`);
  paintSwatch();
  const toolButtons = new Map<Tool, HTMLButtonElement>();
  const TOOLS: [Tool, string][] = [
    ['segnala', '⚑ Segnala'],
    ['matita', '✏ Matita'],
    ['gomma', '⌫ Gomma'],
    ['svuota', '🪣 Svuota'],
    ['contagocce', '💧 Contagocce'],
    ['seleziona', '⬚ Seleziona'],
    ['incolla', '📋 Incolla'],
  ];
  for (const [t, text] of TOOLS) {
    const b = document.createElement('button');
    b.textContent = text;
    b.disabled = !editable && !reading(t);
    if (t === 'incolla') b.disabled ||= !clipboard;
    b.onclick = () => {
      tool = t;
      for (const [k, el] of toolButtons) el.className = k === tool ? 'on' : '';
      form.style.display = tool === 'segnala' ? '' : 'none';
      redraw();
    };
    toolButtons.set(t, b);
    bar.append(b);
  }
  for (const [k, el] of toolButtons) el.className = k === tool ? 'on' : '';
  const undo = document.createElement('button');
  undo.textContent = '↶';
  undo.title = 'Annulla (Ctrl+Z)';
  const redo = document.createElement('button');
  redo.textContent = '↷';
  redo.title = 'Ripeti (Ctrl+Y)';
  const saveBtn = document.createElement('button');
  saveBtn.className = 'act';
  saveBtn.textContent = 'Salva ritocco';
  saveBtn.disabled = true;
  const copyBtn = document.createElement('button');
  copyBtn.textContent = '⧉ Copia';
  copyBtn.title = 'Copia i pixel selezionati: poi Incolla, anche su un altro sprite';
  copyBtn.disabled = true;
  const clearSel = document.createElement('button');
  clearSel.textContent = '✕ Selezione';
  clearSel.title = 'Togli tutta la selezione';
  clearSel.disabled = true;
  if (!img.grid) bar.append(copyBtn, clearSel);
  if (editable) bar.append(swatch, undo, redo, saveBtn);

  // the stage: the sprite big, the pins, and the sheet next to it
  const row = document.createElement('div');
  row.className = 'stage-row';
  const stage = document.createElement('div');
  stage.className = 'stage';
  const view = document.createElement('canvas');
  view.className = 'px';
  view.width = W * z;
  view.height = H * z;
  const vctx = view.getContext('2d')!;
  vctx.imageSmoothingEnabled = false;
  const redraw = () => {
    vctx.clearRect(0, 0, view.width, view.height);
    vctx.drawImage(d.canvas, 0, 0, view.width, view.height);
    // the selection: a light veil and a dashed edge where it ends
    vctx.fillStyle = 'rgba(80, 200, 255, 0.35)';
    vctx.strokeStyle = '#1a8fd0';
    vctx.lineWidth = 2;
    const sel = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && selected[y * W + x] === 1;
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        if (!sel(x, y)) continue;
        vctx.fillRect(x * z, y * z, z, z);
        vctx.beginPath();
        if (!sel(x, y - 1)) vctx.rect(x * z, y * z, z, 0);
        if (!sel(x, y + 1)) vctx.rect(x * z, (y + 1) * z, z, 0);
        if (!sel(x - 1, y)) vctx.rect(x * z, y * z, 0, z);
        if (!sel(x + 1, y)) vctx.rect((x + 1) * z, y * z, 0, z);
        vctx.stroke();
      }
    // the piece to paste, under the pointer (its top-left corner on the pixel)
    if (tool === 'incolla' && clipboard && hover) {
      const t = document.createElement('canvas');
      t.width = clipboard.width;
      t.height = clipboard.height;
      t.getContext('2d')!.putImageData(clipboard, 0, 0);
      vctx.globalAlpha = 0.75;
      vctx.drawImage(t, hover.x * z, hover.y * z, t.width * z, t.height * z);
      vctx.globalAlpha = 1;
      vctx.strokeStyle = '#f0b44e';
      vctx.strokeRect(hover.x * z, hover.y * z, t.width * z, t.height * z);
    }
  };
  redraw();
  stage.append(view);
  row.append(stage);
  void reference(img.key, H * z).then((r) => r && row.append(r));
  const pin = (x: number, y: number, cls: string) => {
    const p = document.createElement('div');
    p.className = `pin ${cls}`;
    p.style.left = `${(x + 0.5) * z}px`;
    p.style.top = `${(y + 0.5) * z}px`;
    stage.append(p);
    return p;
  };
  for (const f of flagsOf(img.key)) pin(f.x, f.y, f.state);

  const form = document.createElement('div');
  form.className = 'form';
  form.style.display = tool === 'segnala' ? '' : 'none';
  const note = document.createElement('input');
  note.placeholder = 'Clicca sul difetto, poi scrivi cosa non va (facoltativo)';
  const send = document.createElement('button');
  send.className = 'act';
  send.textContent = 'Segnala';
  send.disabled = true;
  form.append(note, send);

  let spot: { x: number; y: number } | null = null;
  let ghost: HTMLElement | null = null;
  const cell = (e: PointerEvent) => {
    const r = view.getBoundingClientRect();
    return { x: Math.floor((e.clientX - r.left) / z), y: Math.floor((e.clientY - r.top) / z) };
  };
  const changed = () => {
    dirty = true;
    saveBtn.disabled = false;
    redraw();
  };
  const snapshot = () => {
    past.push(work.getImageData(0, 0, W, H));
    future.length = 0;
  };
  let unselect = false;
  const selCount = () => selected.reduce((a, b) => a + b, 0);
  const selChanged = () => {
    const n = selCount();
    copyBtn.disabled = n === 0;
    clearSel.disabled = n === 0;
    copyBtn.textContent = n ? `⧉ Copia (${n} px)` : '⧉ Copia';
    redraw();
  };
  const apply = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    if (tool === 'seleziona') {
      selected[y * W + x] = unselect ? 0 : 1;
      selChanged();
      return;
    }
    if (tool === 'gomma') work.clearRect(x, y, 1, 1);
    else if (tool === 'matita') {
      const px = work.createImageData(1, 1);
      px.data.set(color);
      work.putImageData(px, x, y);
    }
    changed();
  };
  let drawing = false;
  stage.onpointerdown = (e) => {
    const { x, y } = cell(e);
    if (tool === 'segnala') {
      spot = { x, y };
      ghost?.remove();
      ghost = pin(x, y, 'new');
      send.disabled = false;
      note.focus();
      return;
    }
    if (tool === 'incolla') {
      if (!clipboard) return;
      // stamped over the sprite: only the copied pixels, the rest stays as it is (what falls
      // outside the sprite is cut)
      snapshot();
      const t = document.createElement('canvas');
      t.width = clipboard.width;
      t.height = clipboard.height;
      t.getContext('2d')!.putImageData(clipboard, 0, 0);
      work.drawImage(t, x, y);
      changed();
      return;
    }
    if (tool === 'contagocce') {
      const p = work.getImageData(x, y, 1, 1).data;
      if (p[3]) color = [p[0]!, p[1]!, p[2]!, 255];
      paintSwatch();
      return;
    }
    if (tool === 'svuota') {
      // a patch of glow left in a hollow: everything connected to this pixel and close in colour
      const data = work.getImageData(0, 0, W, H);
      const px = data.data;
      const at = (y * W + x) * 4;
      if (!px[at + 3]) return;
      snapshot();
      const ref = [px[at]!, px[at + 1]!, px[at + 2]!];
      const seen = new Uint8Array(W * H);
      const stack = [y * W + x];
      while (stack.length) {
        const i = stack.pop()!;
        if (seen[i]) continue;
        seen[i] = 1;
        const o = i * 4;
        if (!px[o + 3] || Math.hypot(px[o]! - ref[0]!, px[o + 1]! - ref[1]!, px[o + 2]! - ref[2]!) > FLOOD_TOLERANCE) continue;
        px[o + 3] = 0;
        const cx = i % W;
        if (cx > 0) stack.push(i - 1);
        if (cx < W - 1) stack.push(i + 1);
        if (i >= W) stack.push(i - W);
        if (i < W * (H - 1)) stack.push(i + W);
      }
      work.putImageData(data, 0, 0);
      changed();
      return;
    }
    if (tool === 'seleziona') unselect = e.button === 2 || e.shiftKey;
    else snapshot();
    drawing = true;
    stage.setPointerCapture(e.pointerId);
    apply(x, y);
  };
  stage.oncontextmenu = (e) => e.preventDefault();
  stage.onpointermove = (e) => {
    const c = cell(e);
    if (drawing) apply(c.x, c.y);
    if (tool === 'incolla' && (c.x !== hover?.x || c.y !== hover?.y)) {
      hover = c;
      redraw();
    }
  };
  stage.onpointerleave = () => {
    hover = null;
    if (tool === 'incolla') redraw();
  };
  copyBtn.onclick = () => {
    let x0 = W, y0 = H, x1 = -1, y1 = -1;
    for (let i = 0; i < W * H; i++)
      if (selected[i]) {
        const x = i % W, y = Math.floor(i / W);
        x0 = Math.min(x0, x);
        y0 = Math.min(y0, y);
        x1 = Math.max(x1, x);
        y1 = Math.max(y1, y);
      }
    if (x1 < 0) return;
    const src = work.getImageData(x0, y0, x1 - x0 + 1, y1 - y0 + 1);
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) if (!selected[y * W + x]) src.data[((y - y0) * src.width + (x - x0)) * 4 + 3] = 0;
    clipboard = src;
    const paste = toolButtons.get('incolla')!;
    paste.disabled = !editable;
    copyBtn.textContent = `✓ Copiati ${selCount()} px`;
  };
  clearSel.onclick = () => {
    selected.fill(0);
    selChanged();
  };
  stage.onpointerup = () => (drawing = false);
  const step = (from: ImageData[], to: ImageData[]) => {
    const s = from.pop();
    if (!s) return;
    to.push(work.getImageData(0, 0, W, H));
    work.putImageData(s, 0, 0);
    changed();
  };
  undo.onclick = () => step(past, future);
  redo.onclick = () => step(future, past);
  modal.onkeydown = (e) => {
    if (!(e.ctrlKey || e.metaKey)) return;
    if (e.key === 'z') step(past, future);
    else if (e.key === 'y') step(future, past);
    else return;
    e.preventDefault();
  };
  saveBtn.onclick = async () => {
    saveBtn.disabled = true;
    const png = d.canvas.toDataURL('image/png').split(',')[1];
    const r = await fetch('/__grafica/save', { method: 'POST', body: JSON.stringify({ sprite: img.key, png }) });
    if (!r.ok) {
      alert(`Non salvato: ${(await r.json()).error}`);
      saveBtn.disabled = false;
      return;
    }
    dirty = false;
    drawn.set(img.key, { canvas: d.canvas, holes: holes(work, W, H) });
    await loadFlags();
    render();
    void openCard(card, variant);
  };

  const submit = async () => {
    if (!spot) return;
    await fetch('/__grafica/flag', { method: 'POST', body: JSON.stringify({ sprite: img.key, ...spot, note: note.value }) });
    await loadFlags();
    render();
    void openCard(card, variant);
  };
  send.onclick = () => void submit();
  note.onkeydown = (e) => {
    if (e.key === 'Enter') void submit();
    e.stopPropagation();
  };

  const list = document.createElement('div');
  list.className = 'flags';
  for (const f of flagsOf(img.key).slice().reverse()) list.append(flagRow(f, img, card, variant));

  const hint = document.createElement('div');
  hint.className = 'hint';
  hint.textContent = old
    ? 'Versione vecchia: non si salva. Seleziona i pixel da prendere (trascina; tasto destro o Maiusc per toglierli), Copia, poi torna al disegno attuale e usa Incolla: il pezzo segue il mouse, un clic lo appoggia (↶ se non va).'
    : editable
    ? 'Seleziona / Copia / Incolla: prendi un pezzo (anche da una versione "vecchio") e appoggialo sopra; tasto destro o Maiusc toglie dalla selezione. Svuota: un clic cancella tutta la macchia di colore simile attaccata a quel punto (l\'alone negli incavi); se prende troppo, ↶. Contagocce: prendi un colore dallo sprite (il contorno). Matita e gomma: clicca o trascina. Salva ritocco: lo sprite non viene più sovrascritto dallo script, e c\'è una copia di com\'era. ← → disegno precedente / successivo.'
    : 'Disegnato dal codice: si può solo segnalare. ← → disegno precedente / successivo.';
  modal.append(head, vars, bar, row, form, list, hint);
  if (!modal.open) modal.showModal();
}

function flagRow(f: Flag, img: Img, card: Card, variant: number): HTMLElement {
  const row = document.createElement('div');
  row.className = 'flagrow';
  const st = document.createElement('span');
  st.className = `st ${f.state}`;
  st.textContent = f.state;
  const note = document.createElement('span');
  note.className = 'note';
  note.textContent = `${f.note || '(senza nota)'} · punto ${f.x},${f.y} · ${new Date(f.at).toLocaleDateString('it-IT')}`;
  row.append(st, note);
  if (f.state !== 'aperta' && !img.grid) {
    // before (the copy taken when it was reported) and after (the file now)
    const ba = document.createElement('div');
    ba.className = 'ba';
    for (const [t, src] of [['prima', `/__grafica/prima/${f.id}.png`], ['dopo', `${img.url}?t=${Date.now()}`]] as const) {
      const fig = document.createElement('figure');
      fig.style.margin = '0';
      const im = document.createElement('img');
      im.className = 'px';
      im.src = src;
      im.onload = () => (im.style.width = `${im.naturalWidth * 3}px`);
      const cap = document.createElement('figcaption');
      cap.textContent = t;
      fig.append(im, cap);
      ba.append(fig);
    }
    row.append(ba);
  }
  const act = (text: string, state: State, ghost = false) => {
    const b = document.createElement('button');
    b.className = `act${ghost ? ' ghost' : ''}`;
    b.textContent = text;
    b.onclick = async () => {
      await fetch('/__grafica/state', { method: 'POST', body: JSON.stringify({ id: f.id, state }) });
      await loadFlags();
      render();
      void openCard(card, variant);
    };
    row.append(b);
  };
  if (f.state === 'risolta') {
    act('Va bene, chiudi', 'chiusa');
    act('Non ancora', 'aperta', true);
  } else if (f.state === 'chiusa') act('Riapri', 'aperta', true);
  return row;
}

modal.addEventListener('cancel', (e) => {
  if (!leave()) e.preventDefault();
});
document.addEventListener('keydown', (e) => {
  if (!modal.open || !current || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
  const i = visible.indexOf(current.card);
  const next = visible[(i + (e.key === 'ArrowRight' ? 1 : -1) + visible.length) % visible.length];
  if (next) void openCard(next);
});

// ---- start -----------------------------------------------------------------------------------

setBg(prefs.bg ?? 'scacchi');
seg('bg', Object.keys(BGS), document.body.dataset.bg!, (v) => {
  setBg(v);
  savePrefs();
});
seg('zoom', ['2', '3', '4', '6'], String(zoom), (v) => {
  zoom = Number(v);
  savePrefs();
  render();
});
seg('filter', ['tutti', 'sospetti', 'segnalati', 'da verificare'], filter, (v) => {
  filter = v;
  savePrefs();
  render();
});
document.getElementById('q')!.oninput = () => render();
document.getElementById('count')!.textContent = 'carico i disegni…';
await loadFlags().catch(() => undefined);
origins = await (await fetch('/__grafica/origini')).json().catch(() => ({}));
const all = sections.flatMap((s) => s.subs.flatMap((sub) => sub.cards.flatMap((c) => c.imgs)));
await Promise.all(all.map(async (img) => drawn.set(img.key, await draw(img))));
render();

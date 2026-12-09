/**
 * "Pannello di prova": the test parameters (the ?query the test pilot uses) as buttons, for trying
 * the game on a phone. Only with the test tools (devTools.ts: dev server and `npm run prova`),
 * never in the published game. Every button only reloads the page with existing parameters: no
 * second road into the game. Minigames replace the parameters (they are benches); places and
 * state add theirs to the ones already there, so they combine (e.g. lago + monetine).
 */
import { PROVA } from '../devTools';
import './testPanel.css';

interface Choice {
  readonly label: string;
  /** the parameters it sets ('' = present without a value) */
  readonly params: Readonly<Record<string, string>>;
}
interface Group {
  readonly title: string;
  /** true: the page starts from these parameters only; false: they join the current ones */
  readonly replace: boolean;
  readonly choices: readonly Choice[];
}

const RARITIES = [
  ['comune', 'Comune'],
  ['noncomune', 'Non comune'],
  ['raro', 'Raro'],
  ['leggendario', 'Leggendario'],
] as const;

const GROUPS: readonly Group[] = [
  { title: 'Giro di lenza', replace: true, choices: [...RARITIES.map(([k, l]) => ({ label: l, params: { lenza: k } })), { label: 'Tutorial', params: { lenza: 'tutorial' } }] },
  { title: 'Segui il volo (retino)', replace: true, choices: RARITIES.map(([k, l]) => ({ label: l, params: { retino: k } })) },
  {
    title: 'Luoghi',
    replace: false,
    choices: [
      { label: 'Lago', params: { lago: '', stanza: 'lago' } },
      { label: 'Acque Profonde', params: { abissi: '' } },
      { label: 'Isola', params: { isola: '' } },
      { label: 'Prato Alto', params: { prato: '' } },
      { label: 'Museo', params: { stanza: 'museo' } },
      { label: 'Giardino', params: { stanza: 'cortile' } },
    ],
  },
  {
    title: 'Stato',
    replace: false,
    choices: [
      { label: 'Sblocca tutto', params: { sblocca: '' } },
      { label: '500 monetine', params: { monetine: '500' } },
      { label: 'Trofei', params: { trofei: '' } },
      { label: 'Materiali', params: { materiali: '' } },
      ...[1, 2, 3].map((n) => ({ label: `Assente ${n}`, params: { assente: String(n) } })),
    ],
  },
  {
    title: 'Barca',
    replace: false,
    choices: [{ label: 'Nuova', params: { barca: 'nuova' } }, ...[0, 1, 2, 3].map((n) => ({ label: `Tappa ${n}`, params: { barca: String(n) } }))],
  },
  { title: 'Colonia', replace: false, choices: [0, 1, 2, 3, 4, 5].map((n) => ({ label: `Tappa ${n}`, params: { colonia: String(n) } })) },
  {
    title: 'Ospite al cancello',
    replace: false,
    choices: [
      { label: 'Lui', params: { ospite: 'lui' } },
      { label: 'Cugina', params: { ospite: 'cugina' } },
      { label: 'Amica', params: { ospite: 'amica' } },
    ],
  },
];

function reloadWith(params: Readonly<Record<string, string>>, replace: boolean): void {
  const q = replace ? new URLSearchParams() : new URLSearchParams(location.search);
  for (const [k, v] of Object.entries(params)) q.set(k, v);
  // URLSearchParams writes "abissi=" for a bare flag: the game only asks has(), both work
  location.search = q.toString().replace(/=(?=&|$)/g, '');
}

export function mountTestPanel(root: HTMLElement): void {
  const open = document.createElement('button');
  open.className = 'test-panel-open';
  open.textContent = 'Prova';
  open.setAttribute('aria-label', 'Pannello di prova');

  const panel = document.createElement('div');
  panel.className = 'test-panel';
  panel.hidden = true;
  const box = document.createElement('div');
  box.className = 'test-panel-box';
  panel.append(box);

  const head = document.createElement('div');
  head.className = 'test-panel-head';
  const title = document.createElement('strong');
  title.textContent = 'Pannello di prova';
  const close = button('Chiudi', () => (panel.hidden = true));
  head.append(title, close);
  box.append(head);

  const now = document.createElement('p');
  now.className = 'test-panel-now';
  now.textContent = location.search ? `Ora: ${decodeURIComponent(location.search.slice(1))}` : 'Ora: nessun parametro';
  box.append(now, row([button('Togli i parametri', () => (location.search = ''))]));

  for (const g of GROUPS) {
    box.append(heading(g.title), row(g.choices.map((c) => button(c.label, () => reloadWith(c.params, g.replace)))));
  }

  // a fake date (the game day changes at 4:00)
  const date = document.createElement('input');
  date.type = 'date';
  date.className = 'test-panel-date';
  date.value = new URLSearchParams(location.search).get('data') ?? '';
  box.append(heading('Data finta'), row([date, button('Vai', () => date.value && reloadWith({ data: date.value }, false))]));

  // only the test build: there the saves are its own (prova/install.ts), on the dev server they are the developer's
  if (PROVA) {
    const wipe = button('Partita pulita', () => {
      if (!window.confirm('Cancellare tutte le partite di prova su questo telefono? (Le partite vere non si toccano.)')) return;
      localStorage.clear();
      location.search = '';
    });
    wipe.classList.add('danger');
    box.append(heading('Salvataggi di prova'), row([wipe]));
  }

  open.addEventListener('click', () => (panel.hidden = false));
  panel.addEventListener('click', (e) => {
    if (e.target === panel) panel.hidden = true;
  });
  root.append(open, panel);
}

function button(label: string, onClick: () => void): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = label;
  b.addEventListener('click', onClick);
  return b;
}

function heading(text: string): HTMLElement {
  const h = document.createElement('h3');
  h.textContent = text;
  return h;
}

function row(items: readonly HTMLElement[]): HTMLElement {
  const r = document.createElement('div');
  r.className = 'test-panel-row';
  r.append(...items);
  return r;
}

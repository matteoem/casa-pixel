import { gameNowOf, mealDue, PHASE_LABEL, type Phase } from '../core/calendar';
import { quizzesOn, QUIZ_GOAL, type GameState } from '../core/state';
import { questStatus } from '../core/quests';
import { dayKey } from '../core/time';
import { now } from '../game/store';
import { h } from './modal';

/**
 * Today's quests. A button in the level badge says how many are left ("📋 Oggi 4"); the list
 * under it stays closed so the room is free, and opens by itself for a few seconds when there
 * is news (entering the game, a quest done, the afternoon's quests after lunch), or for good
 * with a tap on the button. Done quests shrink to one line; the one just done stays a row
 * while the list shows it (main.ts sparkles it). Tapping a quest opens the Reminders app.
 */
const SHORT: Record<string, string> = {
  scheda: 'Scheda della patente',
  quiz: 'Quiz',
  doccia: 'Doccia',
  chiama: 'Telefonata',
  letto: 'Rifare il letto',
  pulire: 'Aspirapolvere',
  annaffiare: 'Annaffiare le piante',
  armadio: 'Riordinare l\'armadio',
  apparecchiare: 'Apparecchiare',
  stendere: 'Stendere i panni',
  piatti: 'Lavare i piatti',
  bagno: 'Pulire il bagno',
  amica: 'Sentire un\'amica',
  spesa: 'Fare la spesa',
  cartelli: 'Allenamento cartelli',
  pesca: 'Pescare 3 pesci',
  cucina: 'Piatto da 2 stelle',
};

const OPEN_KEY = 'casa:quests-open';
/** how long the list shows itself when there is news */
const PEEK_MS = 4000;
const PHASES: readonly Phase[] = ['mattina', 'pomeriggio', 'sera'];

let peekNow: ((ms?: number) => void) | null = null;

/** Opens the list for a while (the tutorial shows it while it talks about it); 0 closes it. */
export function peekQuests(ms = PEEK_MS): void {
  peekNow?.(ms);
}

export function mountQuestHud(
  hud: HTMLElement,
  badge: HTMLElement,
  subscribe: (l: (s: GameState) => void) => void,
  openReminders: () => void,
): void {
  const count = h('b', 'today-count', '');
  const arrow = h('span', 'today-arrow', '');
  const toggle = h('button', 'badge-today', undefined, [h('span', '', '📋 Oggi'), count, arrow]);
  badge.append(toggle);
  const list = h('div', 'quests');
  hud.append(list);

  let pinned = false;
  try {
    pinned = window.localStorage.getItem(OPEN_KEY) === '1';
  } catch {
    // closed by default
  }
  /** open for a while (news, the tutorial): the timer closes it, not the clock (?veloce speeds timers only) */
  let peeking = false;
  let peekTimer = 0;
  let last: GameState | null = null;
  let prevDone: Set<string> | null = null;
  let prevShown: Set<string> | null = null;
  /** quests done while the list is showing: they stay rows until it closes */
  let fresh = new Set<string>();

  const isOpen = () => pinned || peeking;
  const layout = () => {
    const open = isOpen();
    list.classList.toggle('open', open);
    arrow.textContent = open ? '▴' : '▾';
    if (!open && fresh.size && last) {
      fresh = new Set();
      render(last);
    }
  };
  const peek = (ms = PEEK_MS) => {
    window.clearTimeout(peekTimer);
    peeking = ms > 0;
    if (peeking)
      peekTimer = window.setTimeout(() => {
        peeking = false;
        layout();
      }, ms);
    layout();
  };
  peekNow = peek;

  const render = (s: GameState) => {
    last = s;
    const status = questStatus(s, gameNowOf(s.calendar), now());
    const done = new Set(status.filter((q) => q.done).map((q) => q.id));
    const shown = new Set(status.map((q) => q.id));
    // news: something done, or new quests (after lunch); on entering, the day's list once
    const news = prevDone === null || [...done].some((id) => !prevDone!.has(id)) || [...shown].some((id) => !prevShown!.has(id));
    for (const id of done) if (prevDone && !prevDone.has(id)) fresh.add(id);
    prevDone = done;
    prevShown = shown;

    const todo = status.filter((q) => !q.done);
    count.textContent = todo.length ? String(todo.length) : '✓';
    toggle.classList.toggle('all-done', todo.length === 0);

    const phaseNow = PHASES.indexOf(s.calendar.phase);
    const quizzes = Math.min(quizzesOn(s, dayKey(now())), QUIZ_GOAL);
    const row = (q: (typeof status)[number]) => {
      const label = q.id === 'quiz' ? `Quiz ${quizzes}/${QUIZ_GOAL}` : (SHORT[q.id] ?? q.title);
      // left over from an earlier part of the day: it can still be done
      const late = q.phase && PHASES.indexOf(q.phase) < phaseNow ? h('span', 'quests-when', `· ${q.phase}`) : null;
      const el = h('button', `quests-row${q.done ? ' done' : ''}${q.id === 'scheda' ? ' main' : ''}`, undefined, [
        h('span', 'quests-check', q.done ? '✓' : ''),
        h('span', '', label),
        ...(late && !q.done ? [late] : []),
      ]);
      el.dataset.quest = q.id;
      el.onclick = openReminders;
      return el;
    };
    const finished = status.filter((q) => q.done && !fresh.has(q.id));
    const names = finished.map((q) => SHORT[q.id] ?? q.title);
    const summary = finished.length
      ? h('button', 'quests-done', `✓ ${finished.length} ${finished.length === 1 ? 'fatta' : 'fatte'}${finished.length <= 2 ? ` · ${names.join(', ')}` : ''}`)
      : null;
    if (summary) summary.onclick = openReminders;
    // what moves the day on: the meal of the phase, or the bed in the evening
    const meal = mealDue(s.calendar);
    const next = h('div', 'quests-next', meal === 'pranzo' ? '🍝 Poi il pranzo ai fornelli' : meal === 'cena' ? '🍲 Poi la cena ai fornelli' : '🛏 Poi a letto, per il giorno dopo');
    list.replaceChildren(
      h('div', 'quests-head', `Giorno ${s.calendar.day} · ${PHASE_LABEL[s.calendar.phase]}`),
      ...(todo.length ? [] : [h('div', 'quests-all', 'Tutto fatto per oggi ✓')]),
      ...status.filter((q) => !q.done || fresh.has(q.id)).map(row),
      ...(summary ? [summary] : []),
      next,
    );
    if (news) peek();
    else layout();
  };

  toggle.onclick = () => {
    pinned = !isOpen();
    peeking = false;
    window.clearTimeout(peekTimer);
    try {
      window.localStorage.setItem(OPEN_KEY, pinned ? '1' : '0');
    } catch {
      // not remembered
    }
    layout();
  };
  subscribe(render);
}

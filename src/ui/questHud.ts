import { gameNowOf, mealDue, PHASE_LABEL, quizToday } from '../core/calendar';
import { QUIZ_GOAL, type GameState } from '../core/state';
import { questStatus } from '../core/quests';
import { now } from '../game/store';
import { h } from './modal';

/**
 * Today's quests always on screen (top-left, under the level badge): short titles with a tick.
 * Tapping the title folds it to a one-line counter; tapping a quest opens the Reminders app.
 */
const SHORT: Record<string, string> = {
  scheda: 'Scheda della patente',
  quiz: 'Fare 10 quiz',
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

const FOLD_KEY = 'casa:quests-folded';

export function mountQuestHud(
  hud: HTMLElement,
  subscribe: (l: (s: GameState) => void) => void,
  openReminders: () => void,
): void {
  const title = h('button', 'quests-title', '');
  const list = h('div', 'quests-list');
  const el = h('div', 'quests', undefined, [title, list]);
  hud.append(el);
  let folded = false;
  try {
    folded = window.localStorage.getItem(FOLD_KEY) === '1';
  } catch {
    // default unfolded
  }
  let last: GameState | null = null;
  const render = (s: GameState) => {
    last = s;
    const status = questStatus(s, gameNowOf(s.calendar), now());
    const todo = status.filter((q) => !q.done).length;
    const day = `Giorno ${s.calendar.day} · ${PHASE_LABEL[s.calendar.phase]}`;
    title.textContent = folded ? `▸ ${day}: ${todo === 0 ? 'tutto fatto ✓' : `${todo} da fare`}` : `▾ ${day}${todo === 0 ? ' · tutto fatto ✓' : ''}`;
    // what moves the day on: the meal of the phase, or the bed in the evening
    const meal = mealDue(s.calendar);
    const next = h('div', 'quests-next', meal === 'pranzo' ? '🍝 Pranzo ai fornelli' : meal === 'cena' ? '🍲 Cena ai fornelli' : '🛏 A letto, per il giorno dopo');
    list.replaceChildren(
      next,
      ...status.map((q) => {
        const row = h('button', `quests-row ${q.done ? 'done' : ''} ${q.id === 'scheda' ? 'main' : ''}`, undefined, [
          h('span', 'quests-check', q.done ? '✓' : ''),
          h('span', '', q.id === 'quiz' && !q.done ? `Fare 10 quiz (${Math.min(quizToday(s), QUIZ_GOAL)}/${QUIZ_GOAL})` : (SHORT[q.id] ?? q.title)),
        ]);
        row.dataset.quest = q.id;
        row.onclick = openReminders;
        return row;
      }),
    );
    el.classList.toggle('folded', folded);
  };
  title.onclick = () => {
    folded = !folded;
    try {
      window.localStorage.setItem(FOLD_KEY, folded ? '1' : '0');
    } catch {
      // not persisted
    }
    if (last) render(last);
  };
  subscribe(render);
}

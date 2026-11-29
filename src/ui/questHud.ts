import { questStatus, type GameState } from '../core/state';
import { now } from '../game/store';
import { h } from './modal';

/**
 * Today's quests always on screen (top-left, under the level badge): short titles with a tick.
 * Tapping the title folds it to a one-line counter; tapping a quest opens the Reminders app.
 */
const SHORT: Record<string, string> = {
  scheda: 'Scheda della patente',
  cena: 'Cucinare la cena',
  pranzo: 'Pranzo per domani',
  doccia: 'Doccia',
  letto: 'Rifare il letto',
  pulire: 'Pulire casa',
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
    const status = questStatus(s, now());
    const todo = status.filter((q) => !q.done).length;
    title.textContent = folded ? `▸ Oggi: ${todo === 0 ? 'tutto fatto ✓' : `${todo} da fare`}` : `▾ Oggi${todo === 0 ? ' · tutto fatto ✓' : ''}`;
    list.replaceChildren(
      ...status.map((q) => {
        const row = h('button', `quests-row ${q.done ? 'done' : ''} ${q.id === 'scheda' ? 'main' : ''}`, undefined, [
          h('span', 'quests-check', q.done ? '✓' : ''),
          h('span', '', SHORT[q.id] ?? q.title),
        ]);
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

import type { DayGoal, Neglect } from '../core/daily';
import { QUIZ_GOAL } from '../core/state';
import type { Streak } from '../core/streak';
import { h, type Modal, type ModalStack } from './modal';

export interface DayGoalView {
  readonly goal: DayGoal;
  readonly streak: Streak;
  readonly neglect: Neglect;
  readonly missed: number;
  /** names of the food that went off */
  readonly lost: readonly string[];
  /** the next streak prize (null: all won) */
  readonly next: { readonly days: number; readonly inDays: number } | null;
}

/**
 * "Il tuo obiettivo di oggi": her goal as a player (not the character's quests), shown when she
 * comes in: the 10 quizzes and a scheda, the streak, and what her absence did to the house.
 */
export function showDayGoal(hud: HTMLElement, modals: ModalStack, v: DayGoalView, openCalendar: () => void): Promise<void> {
  return new Promise((resolve) => {
    const row = (done: boolean, text: string) => h('div', `goal-row ${done ? 'done' : ''}`, undefined, [h('span', 'goal-check', done ? '✓' : ''), h('span', '', text)]);
    const quiz = Math.min(v.goal.quizzes, QUIZ_GOAL);
    const lines: HTMLElement[] = [
      row(quiz >= QUIZ_GOAL, `10 quiz (${quiz}/${QUIZ_GOAL})`),
      row(v.goal.scheda, 'Una scheda della patente'),
    ];
    const s = v.streak;
    const streak = s.current > 0 ? `🔥 ${s.current} ${s.current === 1 ? 'giorno' : 'giorni'} di fila${s.jokers ? ` · ${s.jokers} jolly` : ''}` : '🔥 Nessuna serie in corso: si comincia oggi!';
    const notes: HTMLElement[] = [h('div', 'goal-note', streak)];
    // the prizes are on the Calendar: a tap opens it
    let toCalendar = false;
    if (v.next) {
      const n = v.next.inDays;
      const when = n <= 0 ? 'oggi, se completi la giornata' : n === 1 ? 'domani' : `tra ${n} giorni`;
      const link = h('button', 'goal-note goal-prize', `🎁 Prossimo premio: ${when} (${v.next.days} di fila) ›`);
      link.onclick = () => {
        toCalendar = true;
        close();
      };
      notes.push(link);
    }
    if (v.neglect > 0) notes.push(h('div', 'goal-note sad', v.missed === 1 ? '🥀 Ieri niente quiz: la casa è un po’ triste.' : `🥀 Da ${v.missed} giorni niente quiz: la casa ne risente.`));
    // a long list would fill the card: the first few, then how many more
    const lost = v.lost.length > 4 ? `${v.lost.slice(0, 4).join(', ')} e altre ${v.lost.length - 4} cose` : v.lost.join(', ');
    if (v.lost.length) notes.push(h('div', 'goal-note sad', `🧀 Nel frigo è andato a male: ${lost}.`));
    const ok = h('button', 'picker-ok', v.goal.done ? 'Evviva!' : 'Ci penso io!');
    const panel = h('div', 'panel day-goal', undefined, [
      h('div', 'panel-title', v.goal.done ? 'Obiettivo di oggi: fatto!' : 'Il tuo obiettivo di oggi'),
      h('div', 'goal-rows', undefined, lines),
      ...notes,
      h('div', 'panel-buttons', undefined, [ok]),
    ]);
    const veil = h('div', 'veil', undefined, [panel]);
    hud.append(veil);
    const close = () => {
      modals.remove(modal);
      veil.remove();
      resolve();
      if (toCalendar) openCalendar();
    };
    const modal: Modal = {
      onKey(k) {
        if (k === 'a' || k === 'b' || k === 'start') close();
      },
    };
    ok.onclick = close;
    modals.push(modal);
  });
}

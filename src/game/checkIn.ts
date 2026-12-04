import { logEvent } from './log';
import { INGREDIENTS, SPOILS_AFTER } from '../content/cookbook';
import { missedDays, neglectOf, spoil, todayGoal, wakeAfterAbsence, type Neglect } from '../core/daily';
import { streakOf } from '../core/streak';
import { QUIZ_GOAL } from '../core/state';
import { nextPrize } from '../core/streakCalendar';
import { dayKey } from '../core/time';
import { services } from '../services';
import { showDayGoal } from '../ui/dayGoal';
import { think } from '../ui/overlays';
import { now, store } from './store';

/**
 * When she comes in: after missed days a new game day, the food that went off while she was away, her goal of the day (once a
 * day, or every time while the house is sad) and, if she stayed away, a sad thought.
 */
const SHOWN_KEY = (slot: number) => `casa:obiettivo-visto:${slot}`;

/** Generic lines (nothing personal): one set per level of neglect. */
export const SAD_THOUGHTS: Record<Exclude<Neglect, 0>, readonly string[]> = {
  1: ['Mmh… ieri niente quiz.', 'Anche le piante sembrano un po’ giù.'],
  2: ['Due giorni senza quiz…', 'Ho un certo languorino, e c’è polvere dappertutto.'],
  3: ['Sono giorni che non studio…', 'Mi sento stanca, ho una fame da lupi e la casa è un disastro.', `Dai: oggi ${QUIZ_GOAL} quiz e una scheda, e si riparte!`],
};

export async function checkIn(): Promise<void> {
  if (!store.state.tutorialDone) return;
  const { hud, modals } = services();
  const t = now();
  const day = dayKey(t);
  // back after missed days: a new game day starts (the house is not as she left it)
  const woke = wakeAfterAbsence(store.state, t);
  if (woke !== store.state) {
    store.set(woke);
    logEvent('wake', `game day ${woke.calendar.day}`);
  }
  const spoiled = spoil(store.state, t, SPOILS_AFTER);
  if (spoiled.lost.length) {
    store.set(spoiled.state);
    logEvent('spoil', spoiled.lost.join(','));
  }
  const s = store.state;
  const neglect = neglectOf(s, t);
  let seen: string | null = null;
  try {
    seen = window.localStorage.getItem(SHOWN_KEY(store.slot));
  } catch {
    // shown again: no harm
  }
  if (seen === day && neglect === 0 && !spoiled.lost.length) return;
  logEvent('goal', `neglect ${neglect}`);
  await showDayGoal(hud, modals, {
    goal: todayGoal(s, t),
    streak: streakOf(s.streakDays, day, s.jokerGifts),
    neglect,
    missed: missedDays(s, t),
    lost: spoiled.lost.map((id) => INGREDIENTS[id]?.name ?? id),
    next: nextPrize(s, t),
  }, () => services().phone.openApp('calendario'));
  try {
    window.localStorage.setItem(SHOWN_KEY(store.slot), day);
  } catch {
    // not remembered
  }
  if (neglect !== 0) await think(hud, modals, SAD_THOUGHTS[neglect]);
}

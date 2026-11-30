import { progressInLevel } from '../core/economy';
import type { GameState } from '../core/state';
import { sfx } from '../audio/sfx';
import { todayGoal } from '../core/daily';
import { QUIZ_GOAL } from '../core/state';
import { now } from '../game/store';
import { h } from './modal';

/** Small corner badge: level, XP bar, coins, and her goal of the day. Pops when the numbers change. */
export function mountBadge(hud: HTMLElement, subscribe: (l: (s: GameState) => void) => void): void {
  const level = h('span', 'badge-level', '');
  const fill = h('span', 'badge-fill');
  const coins = h('span', 'badge-coins', '');
  const goal = h('span', 'badge-goal', '');
  const el = h('div', 'badge', undefined, [level, h('span', 'badge-bar', undefined, [fill]), coins, goal]);
  hud.append(el);
  let last = '';
  let lastCoins = -1;
  subscribe((s) => {
    const p = progressInLevel(s.xp);
    level.textContent = `Liv ${p.level}`;
    fill.style.width = `${Math.round((p.into / p.needed) * 100)}%`;
    coins.textContent = `● ${s.coins}`;
    // her own goal (real day): the 10 quizzes and a scheda
    const g = todayGoal(s, now());
    goal.textContent = g.done ? 'Oggi: fatto ✓' : `Oggi: quiz ${Math.min(g.quizzes, QUIZ_GOAL)}/${QUIZ_GOAL} · scheda ${g.scheda ? '✓' : '✗'}`;
    goal.classList.toggle('done', g.done);
    const sig = `${s.xp}:${s.coins}`;
    if (last && sig !== last) {
      el.classList.remove('pop');
      void el.offsetWidth;
      el.classList.add('pop');
    }
    if (lastCoins >= 0 && s.coins > lastCoins) sfx.coin();
    lastCoins = s.coins;
    last = sig;
  });
}

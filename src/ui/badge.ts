import { progressInLevel } from '../core/economy';
import type { GameState } from '../core/state';
import { sfx } from '../audio/sfx';
import { h } from './modal';

/**
 * Small corner badge: level, XP bar, coins (the day's quests add their button to it, see
 * questHud.ts). Pops when the numbers change. Returns the badge.
 */
export function mountBadge(hud: HTMLElement, subscribe: (l: (s: GameState) => void) => void): HTMLElement {
  const level = h('span', 'badge-level', '');
  const fill = h('span', 'badge-fill');
  const coins = h('span', 'badge-coins', '');
  const el = h('div', 'badge', undefined, [level, h('span', 'badge-bar', undefined, [fill]), coins]);
  hud.append(el);
  let last = '';
  let lastCoins = -1;
  subscribe((s) => {
    const p = progressInLevel(s.xp);
    level.textContent = `Liv ${p.level}`;
    fill.style.width = `${Math.round((p.into / p.needed) * 100)}%`;
    coins.textContent = `● ${s.coins}`;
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
  return el;
}

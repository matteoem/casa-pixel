import { logEvent } from '../game/log';
import { sfx } from '../audio/sfx';
import { h } from './modal';

/**
 * Reward feedback ("juice"): rewards must be seen and heard, not just written in a dialog.
 * - floating "+12 XP" / "+5 ●" next to the level badge, with a little bounce;
 * - a full-screen celebration for a new level (and a new cooking level);
 * - sparkles bursting out of an element (a quest done, a perfect step…).
 * Pure DOM + CSS animations, over the game.
 */
let hudRoot: HTMLElement | null = null;

export function mountJuice(hud: HTMLElement): void {
  hudRoot = hud;
}

/** A "+N" that floats up from the badge. */
export function floatReward(text: string, kind: 'xp' | 'coin'): void {
  if (!hudRoot) return;
  const badge = hudRoot.querySelector('.badge');
  const el = h('div', `juice-float ${kind}`, text);
  hudRoot.append(el);
  if (badge) {
    const r = badge.getBoundingClientRect();
    const root = hudRoot.getBoundingClientRect();
    el.style.left = `${r.left - root.left + (kind === 'coin' ? r.width - 20 : 30)}px`;
    el.style.top = `${r.bottom - root.top}px`;
    badge.classList.remove('bump');
    void (badge as HTMLElement).offsetWidth;
    badge.classList.add('bump');
  }
  window.setTimeout(() => el.remove(), 1300);
}

/** Little stars bursting out of an element (or a point of the hud). */
export function sparkleBurst(target: Element | { x: number; y: number }, count = 10): void {
  if (!hudRoot) return;
  const root = hudRoot.getBoundingClientRect();
  let x: number;
  let y: number;
  if (target instanceof Element) {
    const r = target.getBoundingClientRect();
    x = r.left - root.left + r.width / 2;
    y = r.top - root.top + r.height / 2;
  } else ({ x, y } = target);
  for (let i = 0; i < count; i++) {
    const s = h('div', 'juice-spark', i % 3 === 0 ? '✦' : '✧');
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.5;
    const dist = 26 + Math.random() * 30;
    s.style.left = `${x}px`;
    s.style.top = `${y}px`;
    s.style.setProperty('--dx', `${Math.cos(angle) * dist}px`);
    s.style.setProperty('--dy', `${Math.sin(angle) * dist}px`);
    s.style.animationDelay = `${Math.random() * 80}ms`;
    hudRoot.append(s);
    window.setTimeout(() => s.remove(), 900);
  }
}

/** the celebrations waiting their turn: one at a time */
let line: Promise<void> = Promise.resolve();

/**
 * True when nothing else talks or asks: no dialog open, no window (the phone excepted: a
 * celebration over an app is fine, it sits on top of it).
 */
function quiet(root: HTMLElement): boolean {
  const dialog = root.querySelector('.dialog');
  if (dialog && !(dialog as HTMLElement).hidden) return false;
  return !document.querySelector('.veil:not(.veil-phone)');
}

/** Waits until the screen is free (checked a few times a second). */
function whenQuiet(root: HTMLElement): Promise<void> {
  return new Promise((resolve) => {
    const check = () => (quiet(root) ? resolve() : window.setTimeout(check, 150));
    check();
  });
}

/** Resolves once no celebration is on screen (a toast waits for it, or it would be lost behind). */
export function whenNoCelebration(): Promise<void> {
  return new Promise((resolve) => {
    const check = () => (document.querySelector('.juice-celebrate') ? window.setTimeout(check, 150) : resolve());
    check();
  });
}

/**
 * Full-screen celebration: rays, sparkles, a big title. Tap (or wait) to continue. Several at
 * once (a trophy, the full day, a level, all from one scheda) go one after the other, and each
 * waits for the dialog or window on screen to close: they never pile up over what she is reading.
 */
export function celebrate(title: string, subtitle = ''): Promise<void> {
  logEvent('party', title);
  if (!hudRoot) return Promise.resolve();
  const root = hudRoot;
  const turn = line.then(() => whenQuiet(root)).then(() => showCelebration(root, title, subtitle));
  line = turn;
  return turn;
}

function showCelebration(root: HTMLElement, title: string, subtitle: string): Promise<void> {
  return new Promise((resolve) => {
    sfx.levelUp();
    const box = h('div', 'juice-celebrate', undefined, [
      h('div', 'juice-rays'),
      h('div', 'juice-title', title),
      ...(subtitle ? [h('div', 'juice-sub', subtitle)] : []),
    ]);
    root.append(box);
    window.setTimeout(() => {
      const r = root.getBoundingClientRect();
      sparkleBurst({ x: r.width / 2, y: r.height / 2 }, 18);
      sfx.sparkle();
    }, 250);
    let closed = false;
    const close = () => {
      if (closed) return;
      closed = true;
      box.classList.add('out');
      window.setTimeout(() => {
        box.remove();
        resolve();
      }, 250);
    };
    box.onclick = close;
    window.setTimeout(close, 2200);
  });
}

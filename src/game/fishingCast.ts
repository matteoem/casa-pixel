import { sfx } from '../audio/sfx';
import type { FishKind } from '../core/books';
import { h, type Modal, type ModalStack } from '../ui/modal';
import { logEvent } from './log';

/** How long the "!" stays: press A within it. */
const BITE_MS = 1100;
const WAIT_MIN_MS = 1400;
const WAIT_MAX_MS = 4200;
/** a nibble of the shadow: A in these ms does nothing (it is not the bite: no harm done) */
const NIBBLE_MS = 380;

export type CastResult = 'bite' | 'early' | 'late' | null;

/**
 * What the fishing looks like, in the lake itself (scenes/fishingStage.ts): she casts from where
 * she stands, the float lands in the water, the fish's shadow comes, nibbles, bites. Only shows:
 * the timing and the outcome are decided here.
 */
export interface FishingStage {
  /** she takes out the rod, facing the water; the shadow will be as big as the fish is rare */
  begin(kind: FishKind): void;
  /** the throw: wind-up, the float flies and lands (a splash, rings) */
  cast(): void;
  /** the shadow touches the float: a little dip, a ring */
  nibble(): void;
  /** it bites: the float goes under, "!" over her head, the line pulls */
  bite(): void;
  /** hooked: she holds the bent rod while the quizzes are played */
  hooked(): void;
  /** the fish comes out of the water with a splash (then the reward shows it) */
  landed(): Promise<void>;
  /** gone: the float pops back up, the shadow swims away */
  lost(): Promise<void>;
  /** back to standing, rod away (always called at the end) */
  reset(): void;
}

let stage: FishingStage | null = null;
/** The house scene gives its stage (like the vacuum holder). */
export function setFishingStage(s: FishingStage): void {
  stage = s;
}
export function fishingStage(): FishingStage | null {
  return stage;
}

/**
 * One cast at the lake, the same rules as ever: A casts, the float waits 1.4-4.2 s, then "!" for
 * 1.1 s: A in time and it bites, A before is too early, nothing is too late. Before the bite the
 * shadow nibbles once or twice, and A on a nibble is forgiven. B before casting goes back to the
 * shore. `onCast` takes the cast (false: none left today), `left` says the casts left in one line. Page timers, so ?veloce speeds them up.
 * While it runs `document.body.dataset.pesca` says the phase (for the test pilot).
 */
export function castLine(hud: HTMLElement, modals: ModalStack, kind: FishKind, onCast: () => boolean, left: () => string, tickets: () => number = () => 0): Promise<CastResult> {
  const st = stage;
  return new Promise((resolve) => {
    const hint = h('div', 'fishing-hint');
    const count = h('div', 'fishing-count');
    const box = h('div', 'fishing-hud', undefined, [count, hint]);
    hud.append(box);
    let phase: 'ready' | 'waiting' | 'bite' | 'done' = 'ready';
    let nibbling = false;
    const timers: number[] = [];
    const later = (ms: number, fn: () => void) => timers.push(window.setTimeout(fn, ms));
    const show = () => {
      document.body.dataset.pesca = phase;
      // one line for the casts left: "Lanci 14 · Abissi 4" (core/deep.ts castsLine)
      count.textContent = `${left()}${tickets() > 0 ? ` · 🎫 ${tickets()}` : ''}`;
      hint.textContent = phase === 'ready' ? 'A: lancia la lenza · B: torna a riva' : phase === 'waiting' ? 'Aspetta che abbocchi…' : phase === 'bite' ? 'Ora! Premi A!' : '';
      box.classList.toggle('now', phase === 'bite');
    };
    const finish = (r: CastResult) => {
      if (phase === 'done') return;
      phase = 'done';
      for (const t of timers) window.clearTimeout(t);
      modals.remove(modal);
      box.remove();
      delete document.body.dataset.pesca;
      resolve(r);
    };
    const cast = () => {
      if (!onCast()) return finish(null);
      logEvent('fish', 'cast');
      sfx.whoosh();
      st?.cast();
      phase = 'waiting';
      show();
      const wait = WAIT_MIN_MS + Math.random() * (WAIT_MAX_MS - WAIT_MIN_MS);
      // one or two nibbles before the bite, once the float has settled
      const nibbles = wait > 2600 ? [0.45, 0.75] : [0.7];
      for (const at of nibbles) {
        later(wait * at, () => {
          if (phase !== 'waiting') return;
          nibbling = true;
          st?.nibble();
          later(NIBBLE_MS, () => (nibbling = false));
        });
      }
      later(wait, () => {
        phase = 'bite';
        sfx.sparkle();
        st?.bite();
        show();
        later(BITE_MS, () => finish('late'));
      });
    };
    const press = () => {
      if (phase === 'ready') return cast();
      if (phase === 'waiting' && !nibbling) return finish('early');
      if (phase === 'bite') return finish('bite');
    };
    const modal: Modal = {
      onKey(k) {
        if (k === 'a') press();
        else if (k === 'b' && phase === 'ready') finish(null);
      },
    };
    box.onclick = press;
    modals.push(modal);
    st?.begin(kind);
    show();
  });
}

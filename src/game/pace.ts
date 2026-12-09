import { DEV_TOOLS } from '../devTools';
/**
 * ?veloce (development only): the test scripts do not wait for the shows. Page timers run ten
 * times faster and CSS animations last a blink; the game itself (Phaser: walking) keeps its pace.
 * Imported first by main.ts.
 */
export const FAST = DEV_TOOLS && new URLSearchParams(window.location.search).has('veloce');

if (FAST) {
  const slow = { timeout: window.setTimeout.bind(window), interval: window.setInterval.bind(window) };
  const quick = (ms?: number) => Math.round((ms ?? 0) / 10);
  window.setTimeout = ((fn: TimerHandler, ms?: number, ...rest: unknown[]) => slow.timeout(fn, quick(ms), ...rest)) as typeof window.setTimeout;
  window.setInterval = ((fn: TimerHandler, ms?: number, ...rest: unknown[]) => slow.interval(fn, Math.max(1, quick(ms)), ...rest)) as typeof window.setInterval;
  document.documentElement.classList.add('veloce');
}

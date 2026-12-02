/**
 * "Meno animazioni" (per device, like the audio: it is not game progress). When on, the small
 * signs of life stay still: her breathing, and later the water, leaves and lanterns, the fishing
 * micro-shake. Rewards and the animations that tell what happened are not touched.
 * Until she chooses, it follows the phone's own "reduce motion" setting.
 */
const KEY = 'casa:movimento';

function lessMotion(): boolean {
  try {
    const saved = window.localStorage.getItem(KEY);
    if (saved === 'meno') return true;
    if (saved === 'tutto') return false;
  } catch {
    // no storage: fall back to the phone's setting
  }
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

export function setLessMotion(on: boolean): void {
  try {
    window.localStorage.setItem(KEY, on ? 'meno' : 'tutto');
  } catch {
    // not persisted: it still applies until the page is closed
  }
  current = on;
}

/** Read once and kept in memory: the scenes ask every couple of seconds. */
let current: boolean | null = null;
export function lessMotionNow(): boolean {
  if (current === null) current = lessMotion();
  return current;
}

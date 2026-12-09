import { ghostMet, ghostName, ghostVisit, nextLines } from '../core/lakeGhost';
import { services } from '../services';
import { think } from '../ui/overlays';
import { logEvent } from './log';
import { store } from './store';
import { DEV_TOOLS } from '../devTools';

/**
 * She came to the lake: is the ghost there, and on which spot (world/lake.ts GHOST_SPOTS)? Decided
 * once per visit (core/lakeGhost.ts); dev: ?fantasma makes him come every visit.
 */
export function ghostOnArrival(): number | null {
  const dev = DEV_TOOLS && new URLSearchParams(window.location.search).has('fantasma');
  const s = dev ? { ...store.state, ghost: { ...store.state.ghost, met: null, missed: 99 } } : store.state;
  const v = ghostVisit(s, Math.random);
  if (v.state !== s) store.set(dev ? { ...v.state, ghost: { ...v.state.ghost, missed: 0 } } : v.state);
  if (v.spot !== null) logEvent('ghost', `here ${v.spot}`);
  return v.spot;
}

/** A in front of him: his group of lines (never to her: he talks to the lake), then he is gone. */
export async function listenToGhost(): Promise<void> {
  const g = nextLines(store.state, Math.random);
  if (!g) return;
  logEvent('ghost', g.id);
  const { hud, modals } = services();
  await think(hud, modals, g.lines, undefined, { name: ghostName(store.state), kind: 'ghost' });
  store.set(ghostMet(store.state, g.id));
}

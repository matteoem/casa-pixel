/**
 * Imported first by main.ts: in the test build, before any module reads a save, localStorage
 * becomes the prefixed one (prova/storage.ts). Nothing in the published build.
 */
import { PROVA } from '../devTools';
import { prefixedStorage } from './storage';

export const PROVA_PREFIX = 'casa-prova:';

if (PROVA) {
  const wrapped = prefixedStorage(window.localStorage, PROVA_PREFIX);
  Object.defineProperty(window, 'localStorage', { value: wrapped, configurable: true });
}

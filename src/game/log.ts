import { appendEvent, formatLog, parseLog, type LogEvent } from '../core/eventLog';

/**
 * The event log on this device (core/eventLog.ts): kept in localStorage, copied from
 * Impostazioni > Opzioni avanzate, read by the test scripts (window.__casa.log). Never the texts.
 */
const KEY = 'casa:registro';

export function logEvent(kind: string, detail = ''): void {
  try {
    const log = appendEvent(parseLog(window.localStorage.getItem(KEY)), kind, detail, new Date());
    window.localStorage.setItem(KEY, JSON.stringify(log));
  } catch {
    // no storage: nothing to keep
  }
}

export function readLog(): LogEvent[] {
  try {
    return parseLog(window.localStorage.getItem(KEY));
  } catch {
    return [];
  }
}

export function logText(): string {
  return formatLog(readLog());
}

/** Every JavaScript error, with where it happened. */
export function installErrorLog(): void {
  window.addEventListener('error', (e) => logEvent('error', `${e.message} @ ${e.filename?.split('/').pop() ?? ''}:${e.lineno}:${e.colno} ${e.error?.stack ?? ''}`));
  window.addEventListener('unhandledrejection', (e) => {
    const r = e.reason as { message?: string; stack?: string } | undefined;
    logEvent('error', `promise: ${r?.message ?? String(e.reason)} ${r?.stack ?? ''}`);
  });
}

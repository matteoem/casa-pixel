/**
 * The event log: the last few hundred things that happened (a room, an interaction, a dialog,
 * an app, a reward, an error), to understand afterwards what went wrong on her phone and to let
 * the test scripts check what happened. Only ids and kinds, never the personal texts.
 */
export interface LogEvent {
  /** epoch ms */
  readonly t: number;
  readonly k: string;
  readonly d: string;
}

export const LOG_MAX = 300;
const DETAIL_MAX = 600;

export function parseLog(raw: string | null): LogEvent[] {
  if (!raw) return [];
  try {
    const v: unknown = JSON.parse(raw);
    return Array.isArray(v) ? (v.filter((e) => e && typeof e.t === 'number' && typeof e.k === 'string') as LogEvent[]) : [];
  } catch {
    return [];
  }
}

export function appendEvent(log: readonly LogEvent[], kind: string, detail: string, now: Date): LogEvent[] {
  const next = [...log, { t: now.getTime(), k: kind, d: detail.slice(0, DETAIL_MAX) }];
  return next.length > LOG_MAX ? next.slice(next.length - LOG_MAX) : next;
}

const two = (n: number) => String(n).padStart(2, '0');

export function formatLog(log: readonly LogEvent[]): string {
  return log
    .map((e) => {
      const d = new Date(e.t);
      const when = `${two(d.getDate())}/${two(d.getMonth() + 1)} ${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}`;
      return `${when} ${e.k}${e.d ? ` ${e.d}` : ''}`;
    })
    .join('\n');
}

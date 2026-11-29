import { dayKey, dayNumber, gameMinutes, isWeekend, minutesOf } from './time';

/**
 * Messages from him in the in-game chat. Each time slot has a weekday and a weekend pool;
 * every day one message per slot is picked, always the same for that date, cycling through a
 * shuffled order so nothing repeats until the pool is used up. Plus messages for fixed dates.
 */
/** A message is a line, or a line with replies she can choose and his answer to each. */
export type MessageItem = string | { readonly text: string; readonly options: readonly string[]; readonly replies: readonly string[] };

export interface MessagePool {
  readonly slots: Readonly<
    Record<string, { readonly time: string; readonly weekday: readonly MessageItem[]; readonly weekend: readonly MessageItem[] }>
  >;
  readonly dated?: Readonly<Record<string, readonly { readonly time: string; readonly text: string }[]>>;
}

export interface ChatMessage {
  readonly id: string;
  readonly slot: string;
  readonly time: string;
  readonly text: string;
  readonly choices?: { readonly options: readonly string[]; readonly replies: readonly string[] };
}

function hash(n: number): number {
  let h = Math.imul(n ^ 0x27d4eb2d, 0x165667b1);
  h ^= h >>> 15;
  h = Math.imul(h, 0x85ebca77);
  return (h ^ (h >>> 13)) >>> 0;
}

/** Deterministic shuffle of [0..n) for a given cycle (Fisher-Yates with a hash-based RNG). */
function permutation(n: number, seed: number): number[] {
  const p = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = hash(seed * 7919 + i) % (i + 1);
    [p[i], p[j]] = [p[j] as number, p[i] as number];
  }
  return p;
}

/** One fixed shuffled order per slot, walked day by day: any run of `list.length` consecutive
 * days shows every message exactly once (a reshuffle per cycle could repeat across the seam). */
function pick<T>(list: readonly T[], index: number, slotSeed: number): T | undefined {
  if (list.length === 0) return undefined;
  const order = permutation(list.length, slotSeed);
  return list[order[((index % list.length) + list.length) % list.length] ?? 0];
}

function slotSeed(name: string): number {
  return [...name].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7);
}

/** Messages received so far today (game day), in time order. */
export function messagesForDay(pool: MessagePool, now: Date): ChatMessage[] {
  const day = dayKey(now);
  const n = dayNumber(day);
  const weekend = isWeekend(now);
  const nowMin = gameMinutes(now);
  const out: ChatMessage[] = [];
  for (const [slot, def] of Object.entries(pool.slots)) {
    if (minutesOf(def.time) > nowMin) continue;
    const list = weekend ? def.weekend : def.weekday;
    const item = pick(list, n, slotSeed(slot) + (weekend ? 1 : 0));
    if (!item) continue;
    const base = { id: `${day}:${slot}`, slot, time: def.time };
    out.push(typeof item === 'string' ? { ...base, text: item } : { ...base, text: item.text, choices: { options: item.options, replies: item.replies } });
  }
  (pool.dated?.[day] ?? []).forEach((m, i) => {
    if (minutesOf(m.time) <= nowMin) out.push({ id: `${day}:dated${i}`, slot: 'dated', time: m.time, text: m.text });
  });
  return out.sort((a, b) => minutesOf(a.time) - minutesOf(b.time));
}

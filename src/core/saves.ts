import { levelForXp } from './economy';
import { newState, type GameState } from './state';

/**
 * Saves that are never lost.
 *
 * - Three slots ('casa:slot:1..3'), like a video game; the active one is remembered.
 * - Every save carries a version; `migrate` brings an older one up to date step by step and fills
 *   in anything added later (nested objects too). A save from a newer version is refused, never
 *   downgraded.
 * - An unreadable save is put aside ('casa:messo-da-parte:…'), never overwritten, and the most
 *   recent good daily copy is loaded instead.
 * - One copy per day per slot, the last COPIES_KEPT days, restorable into any slot.
 * Pure: works on a KeyValueStore (localStorage in the game, a Map in the tests).
 */
export interface KeyValueStore {
  get(key: string): string | null;
  set(key: string, value: string): void;
  remove(key: string): void;
  keys(): string[];
}

export const SAVE_VERSION = 5;
export const SLOTS = [1, 2, 3] as const;
export type Slot = (typeof SLOTS)[number];
export const COPIES_KEPT = 7;

const LEGACY = 'casa:save';
const LEGACY_KEPT = 'casa:save:prima-degli-slot';
const ACTIVE = 'casa:slot-attivo';
const main = (n: Slot) => `casa:slot:${n}`;
const when = (n: Slot) => `casa:slot:${n}:quando`;
const copyPrefix = (n: Slot) => `casa:slot:${n}:copia:`;
const asidePrefix = (n: Slot) => `casa:messo-da-parte:${n}:`;

// ---- versions -------------------------------------------------------------------------------

type Json = Record<string, unknown>;

function isPlain(v: unknown): v is Json {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/** The defaults, with the saved values on top: also inside nested objects (calendar…). */
function withDefaults(def: Json, data: Json): Json {
  const out: Json = { ...def, ...data };
  for (const [k, v] of Object.entries(def)) {
    const d = data[k];
    if (isPlain(v) && isPlain(d)) out[k] = withDefaults(v, d);
  }
  return out;
}

/**
 * Step from version N to N+1, in order. Add one here (with its test) whenever an update changes
 * the MEANING of saved data; things that are only added need nothing (defaults fill them in).
 */
const STEPS: Record<number, (s: Json) => Json> = {
  // 1 -> 2: the slots arrived; nothing in the game state changed
  1: (s) => s,
  // 2 -> 3: the furniture was redrawn on the grid (new footprints, things on top as separate
  // pieces): the house starts again from the default arrangement; what she bought goes to the backpack
  2: (s) => {
    const home = s.home as { placed?: Json[]; backpack?: Json[] } | null | undefined;
    if (!home) return s;
    const houseOwn = (uid: unknown) => typeof uid === 'string' && /^(salone|cucina|camera|corridoio|bagno|cortile)[:#]/.test(uid);
    const bought = (home.placed ?? []).filter((p) => !houseOwn(p.uid)).map(({ room: _r, x: _x, y: _y, ...rest }) => rest);
    const kept = (home.backpack ?? []).filter((b) => !houseOwn(b.uid));
    return { ...s, home: { placed: [], backpack: [...kept, ...bought], known: [] } };
  },
  // 3 -> 4: barer walls: the two gold-framed paintings and the clock left the starting house; if
  // they are still on her walls they go to the backpack (still hers), once
  3: (s) => {
    const home = s.home as { placed?: Json[]; backpack?: Json[] } | null | undefined;
    if (!home) return s;
    const retired = new Set(['salone:painting', 'salone:wallClock', 'corridoio:painting']);
    const out = (home.placed ?? []).filter((p) => retired.has(p.uid as string));
    if (!out.length) return s;
    return {
      ...s,
      home: {
        ...home,
        placed: (home.placed ?? []).filter((p) => !retired.has(p.uid as string)),
        backpack: [...(home.backpack ?? []), ...out.map(({ room: _r, x: _x, y: _y, ...rest }) => rest)],
      },
    };
  },
  // 4 -> 5: no more magic portions put aside (decided on 10/12 with the developer: she never opened
  // the Zaino and doesn't know she has them; the dust stays). From now on a dish is cooked for a trip.
  4: (s) => {
    const magic = s.magic as Json | null | undefined;
    return magic ? { ...s, magic: { ...magic, portions: 0 } } : s;
  },
};

/** A save of any older version, up to date. Throws if it is not a save, or is from the future. */
export function migrate(raw: unknown): GameState {
  if (!isPlain(raw) || !('xp' in raw || 'version' in raw)) throw new Error('non è un salvataggio');
  let v = typeof raw.version === 'number' ? raw.version : 1;
  if (v > SAVE_VERSION) throw new Error(`salvataggio di una versione più nuova (${v})`);
  let s: Json = raw;
  while (v < SAVE_VERSION) {
    const step = STEPS[v];
    if (!step) throw new Error(`manca la conversione dalla versione ${v}`);
    s = step(s);
    v++;
  }
  return { ...(withDefaults(newState() as unknown as Json, s) as unknown as GameState), version: SAVE_VERSION };
}

// ---- slots ----------------------------------------------------------------------------------

export function activeSlot(kv: KeyValueStore): Slot {
  const n = Number(kv.get(ACTIVE));
  return (SLOTS as readonly number[]).includes(n) ? (n as Slot) : 1;
}

export function setActiveSlot(kv: KeyValueStore, n: Slot): void {
  kv.set(ACTIVE, String(n));
}

function localDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function saveSlot(kv: KeyValueStore, n: Slot, state: GameState, now: Date): void {
  const json = JSON.stringify(state);
  kv.set(main(n), json);
  kv.set(when(n), now.toISOString());
  // the day's copy is the day's last state; only the most recent days are kept
  kv.set(copyPrefix(n) + localDate(now), json);
  const copies = kv.keys().filter((k) => k.startsWith(copyPrefix(n))).sort().reverse();
  for (const old of copies.slice(COPIES_KEPT)) kv.remove(old);
}

export interface Loaded {
  readonly state: GameState;
  /** where it came from: the slot itself, a daily copy (the slot was unreadable), or a new game */
  readonly source: 'slot' | 'copy' | 'new';
  /** what went wrong, if anything (to tell her, and to look into) */
  readonly problem?: string;
}

export function loadSlot(kv: KeyValueStore, n: Slot): Loaded {
  const raw = kv.get(main(n));
  if (raw === null) return { state: newState(), source: 'new' };
  try {
    return { state: migrate(JSON.parse(raw)), source: 'slot' };
  } catch (e) {
    // never lose it: the unreadable data is kept aside as it is
    kv.set(asidePrefix(n) + Date.now(), raw);
    const problem = e instanceof Error ? e.message : String(e);
    for (const c of copiesOf(kv, n)) {
      try {
        return { state: migrate(JSON.parse(kv.get(c.key) ?? '')), source: 'copy', problem };
      } catch {
        // this copy is no good either: try an older one
      }
    }
    return { state: newState(), source: 'new', problem };
  }
}

export interface SlotSummary {
  readonly slot: Slot;
  readonly empty: boolean;
  readonly name?: string | null;
  readonly xp?: number;
  readonly level?: number;
  readonly day?: number;
  readonly lastPlayed?: string | null;
}

function peek(raw: string | null): GameState | null {
  if (!raw) return null;
  try {
    return migrate(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function slotSummaries(kv: KeyValueStore): SlotSummary[] {
  return SLOTS.map((slot) => {
    const raw = kv.get(main(slot));
    if (raw === null) return { slot, empty: true };
    const s = peek(raw) ?? copiesOf(kv, slot).map((c) => peek(kv.get(c.key))).find(Boolean) ?? null;
    if (!s) return { slot, empty: false, name: null, lastPlayed: kv.get(when(slot)) };
    return { slot, empty: false, name: s.playerName, xp: s.xp, level: levelForXp(s.xp), day: s.calendar.day, lastPlayed: kv.get(when(slot)) };
  });
}

export function deleteSlot(kv: KeyValueStore, n: Slot): void {
  for (const k of kv.keys()) if (k === main(n) || k === when(n) || k.startsWith(copyPrefix(n))) kv.remove(k);
}

// ---- daily copies ---------------------------------------------------------------------------

export interface CopyInfo {
  readonly key: string;
  readonly slot: Slot;
  readonly date: string;
  readonly xp: number;
  readonly name: string | null;
}

/** The daily copies of a slot, most recent first (unreadable ones left out). */
export function copiesOf(kv: KeyValueStore, n: Slot): CopyInfo[] {
  return kv
    .keys()
    .filter((k) => k.startsWith(copyPrefix(n)))
    .sort()
    .reverse()
    .flatMap((key) => {
      const s = peek(kv.get(key));
      return s ? [{ key, slot: n, date: key.slice(copyPrefix(n).length), xp: s.xp, name: s.playerName }] : [];
    });
}

/** Puts a copy (of any slot) into a slot. */
export function restoreCopy(kv: KeyValueStore, key: string, to: Slot, now: Date): void {
  const s = peek(kv.get(key));
  if (s) saveSlot(kv, to, s, now);
}

// ---- the save from before the slots -----------------------------------------------------------

/** The single save of the first versions becomes slot 1 (once); a copy of it is kept as it was. */
export function takeOverLegacy(kv: KeyValueStore): void {
  const raw = kv.get(LEGACY);
  if (raw === null) return;
  if (kv.get(LEGACY_KEPT) === null) kv.set(LEGACY_KEPT, raw);
  if (kv.get(main(1)) === null) kv.set(main(1), raw);
  kv.remove(LEGACY);
}

// ---- stores ---------------------------------------------------------------------------------

export function memoryStore(): KeyValueStore {
  const m = new Map<string, string>();
  return { get: (k) => m.get(k) ?? null, set: (k, v) => void m.set(k, v), remove: (k) => void m.delete(k), keys: () => [...m.keys()] };
}

export function browserStore(): KeyValueStore {
  const ls = () => window.localStorage;
  return {
    get: (k) => {
      try {
        return ls().getItem(k);
      } catch {
        return null;
      }
    },
    set: (k, v) => {
      try {
        ls().setItem(k, v);
      } catch {
        // private mode / quota: the game keeps working, progress just isn't persisted
      }
    },
    remove: (k) => {
      try {
        ls().removeItem(k);
      } catch {
        // nothing
      }
    },
    keys: () => {
      try {
        return Object.keys(ls());
      } catch {
        return [];
      }
    },
  };
}

import { ALL_FISH, FISH_SPECIES } from '../content/fish';
import { BOOKS, CASTS_PER_DAY, giveBook, givePieces, pieceIds } from '../core/books';
import { gameNowOf } from '../core/calendar';
import { respawnInsects } from '../core/insects';
import { COLONY_STAGES, MATERIALS } from '../core/colony';
import { activeSlot, browserStore, loadSlot, migrate, saveSlot, setActiveSlot, takeOverLegacy, type Loaded, type Slot } from '../core/saves';
import { QUIZ_GOAL, type GameState } from '../core/state';
import { ALL_RECIPES, INGREDIENTS, RECIPE_BOOK } from '../content/cookbook';
import { unlockEverything } from '../core/debug';
import { claimTree, ORNAMENTS } from '../core/ornaments';
import { POINTS } from '../core/visits';
import { dayKey, dayNumber } from '../core/time';
import { DEV_TOOLS } from '../devTools';

/**
 * The single source of truth at runtime: current state, saved on every change, observable by
 * the HUD and the phone. Time comes from `now()`, which honours ?ora=HH for previews.
 */
type Listener = (s: GameState) => void;

class Store {
  private current: GameState;
  private readonly listeners = new Set<Listener>();
  private readonly persist = browserStore();
  /** the slot being played */
  readonly slot: Slot;
  /** dev only: this slot mirrors her game (never backed up, back to her copy at every start) */
  readonly mirror: boolean = false;
  /** how the slot was loaded: from itself, from a daily copy (it was unreadable), or new */
  readonly loaded: Pick<Loaded, 'source' | 'problem'>;

  constructor() {
    // the single save of the first versions becomes slot 1, once
    takeOverLegacy(this.persist);
    this.slot = activeSlot(this.persist);
    // dev only: slot 3 is a read-only mirror of her latest game, fetched again at every start
    if (import.meta.env.DEV && this.slot === MIRROR_SLOT) {
      this.mirror = true;
      const her = fetchMirror();
      if (her) saveSlot(this.persist, MIRROR_SLOT, her, new Date());
    }
    const r = loadSlot(this.persist, this.slot);
    this.current = r.state;
    this.loaded = { source: r.source, ...(r.problem ? { problem: r.problem } : {}) };
    // dev only: ?monetine=N to try the shop without grinding (absent from the published build)
    if (DEV_TOOLS) {
      const coins = new URLSearchParams(window.location.search).get('monetine');
      if (coins && /^\d+$/.test(coins)) this.current = { ...this.current, coins: Number(coins) };
      // ?sblocca: every recipe, app and ingredient, to test the cooking and the sounds directly
      if (new URLSearchParams(window.location.search).has('sblocca')) this.current = unlockEverything(this.current, ALL_RECIPES, Object.keys(INGREDIENTS));
      // ?trofei: everything a trophy asks for, and 30 days in a row (the portal comes by itself, the streak prizes wait on the Calendar)
      if (new URLSearchParams(window.location.search).has('trofei')) {
        const day = (i: number) => new Date(Date.now() - i * 86400000).toISOString().slice(0, 10);
        this.current = {
          ...this.current,
          schede: [{ day: day(0), errors: 0, at: new Date().toISOString() }],
          exams: [{ day: day(0), errors: 0, at: new Date().toISOString() }],
          quizTotal: 600,
          streakDays: Array.from({ length: 30 }, (_, i) => day(29 - i)),
          cookBook: Object.fromEntries(RECIPE_BOOK.map((r) => [r.id, { best: 3, times: 2 }])),
        };
      }
      const q = new URLSearchParams(window.location.search);
      // ?serie=N: N full days in a row up to yesterday, every prize to collect again (the Calendar)
      const serie = q.get('serie');
      if (serie && /^\d{1,3}$/.test(serie)) {
        const n = Number(serie);
        const t = dayNumber(dayKey(now()));
        const key = (d: number) => new Date(d * 86400000).toISOString().slice(0, 10);
        this.current = { ...this.current, streakDays: Array.from({ length: n }, (_, i) => key(t - n + i)), streakRewards: [], stampSeen: null };
      }
      // ?assente=N: she stayed away N days (the last full day was N+1 days ago, nothing since):
      // plants, dust, cobwebs, a slower her, the food going off (0 = everything fine again)
      const away = q.get('assente');
      if (away && /^\d{1,2}$/.test(away)) {
        const n = Number(away);
        const t = dayNumber(dayKey(now()));
        const last = new Date((t - n - 1) * 86400000).toISOString().slice(0, 10);
        const s = this.current;
        const quizDays = Object.fromEntries(Object.entries(s.quizDays).filter(([d]) => d <= last));
        this.current = {
          ...s,
          streakDays: [...s.streakDays.filter((d) => d < last), last],
          quizDays: n === 0 ? s.quizDays : quizDays,
          schede: n === 0 ? s.schede : s.schede.filter((x) => x.day <= last),
          spoiledMark: null,
          vacuum: null,
          // as if no game day was started today: she wakes to a new one when she comes in
          calendar: { ...s.calendar, realDay: '' },
        };
      }
      // ?cuori=N (0-3, also 2.5): everyone's hearts, to try the gifts and the chats
      const cuori = q.get('cuori');
      if (cuori && /^[0-3](\.5)?$/.test(cuori)) {
        const points = Math.round(Number(cuori) * 2) * POINTS.half;
        const s = this.current;
        this.current = { ...s, friends: Object.fromEntries((['lui', 'cugina', 'amica'] as const).map((g) => [g, { ...(s.friends[g] ?? { gifts: 0 }), points }])) };
      }
      // ?albero: the tree to decorate (in the backpack, if not hers yet) and every ornament in its box
      if (q.has('albero')) {
        const s = this.current;
        const withTree = s.tree.given ? s : (claimTree({ ...s, tree: { ...s.tree, given: false } }, new Date(2026, 11, 1, 12)) ?? s);
        this.current = { ...withTree, tree: { ...withTree.tree, given: true, owned: [...new Set([...withTree.tree.owned, ...ORNAMENTS.map((o) => o.id)])] } };
      }
      // ?giornata: today's quizzes and a scheda (the stamp, the advent box ready)
      if (q.has('giornata')) {
        const today = dayKey(now());
        const s = this.current;
        this.current = {
          ...s,
          quizDays: { ...s.quizDays, [today]: { segnali: [QUIZ_GOAL, 0] } },
          schede: s.schede.some((x) => x.day === today) ? s.schede : [...s.schede, { day: today, errors: 0, at: now().toISOString() }],
          streakDays: s.streakDays.includes(today) ? s.streakDays : [...s.streakDays, today],
          stampSeen: null,
        };
      }
      // ?lago: every normal recipe open, nothing else (the portal to the lake appears in the kitchen)
      if (q.has('lago')) {
        const s = this.current;
        // a dev shortcut: on a new game the tutorial is skipped too
        this.current = { ...s, introDone: true, tutorialDone: true, bonusRecipes: [...new Set([...s.bonusRecipes, ...RECIPE_BOOK.map((r) => r.id)])] };
      }
      // ?quasi=<book>|all: that book (all the lake's) complete but its last piece, to catch the last one
      const quasi = q.get('quasi');
      if (quasi) {
        const books = BOOKS.filter((b) => (quasi === 'all' ? b.lake : b.id === quasi));
        this.current = givePieces(this.current, books.flatMap((b) => pieceIds(b.id).slice(0, -1)));
      }
      // ?lanci=N: only N casts left today (0: the day's casts are over)
      const lanci = q.get('lanci');
      if (lanci && /^\d+$/.test(lanci)) {
        const s = this.current;
        this.current = { ...s, books: { ...s.books, casts: { day: dayKey(now()), count: Math.max(0, CASTS_PER_DAY - Number(lanci)) } } };
      }
      // ?pescati=<id o nome>,<id o nome>|tutti: those fish already in the Bestiario (once each), without fishing them
      const pescati = q.get('pescati');
      if (pescati) {
        const ids = pescati === 'tutti' ? FISH_SPECIES.map((f) => f.id) : pescati.split(',').map((x) => ALL_FISH.find((f) => f.id === x.trim() || f.name.toLowerCase() === x.trim().toLowerCase())?.id).filter((x): x is string => Boolean(x));
        const s = this.current;
        this.current = { ...s, bestiary: { ...s.bestiary, fish: { ...Object.fromEntries(ids.map((id) => [id, 1])), ...s.bestiary.fish } } };
      }
      // ?barca=N: the boat at the pier already at stage N (0-3), looked at, the canal seen (the idea
      // there), no stage done today, the parts of the next one not found yet
      const barca = q.get('barca');
      // ?barca=nuova: the boat as she finds it after the update (not seen, canal not seen, no parts)
      if (barca === 'nuova') this.current = { ...this.current, boat: { stage: 0, lastDay: null, seen: false, parts: [], canal: false, bridge: false, since: null } };
      if (barca && /^[0-3]$/.test(barca)) this.current = { ...this.current, boat: { stage: Number(barca), lastDay: null, seen: true, parts: [], canal: true, bridge: true, since: null } };
      // ?abissi: she starts in the Deep Waters, aboard the trawler (repaired: stage 3)
      if (q.has('abissi')) this.current = { ...this.current, introDone: true, tutorialDone: true, boat: { stage: 3, lastDay: null, seen: true, parts: [], canal: true, bridge: true, since: null } };
      // ?isola: she starts on the Island (the trawler ready, one magic portion at least); ?prato:
      // in the Prato Alto, already small (the same, the portion eaten)
      if (q.has('isola') || q.has('prato')) {
        const s = this.current;
        this.current = { ...s, introDone: true, tutorialDone: true, boat: { stage: 3, lastDay: null, seen: true, parts: [], canal: true, bridge: true, since: null }, magic: { ...s.magic, portions: Math.max(s.magic.portions, q.has('isola') ? 1 : 0), gifted: true } };
      }
      // ?colonia=N: the old colony at stage N (0-5), no stage done today, and today's quizzes enough
      // for any stage (on top of the ones done, in their own chapter)
      const colonia = q.get('colonia');
      if (colonia && /^[0-5]$/.test(colonia)) {
        const s = this.current;
        const today = dayKey(now());
        const most = Math.max(...COLONY_STAGES.map((c) => c.quizzes));
        this.current = { ...s, colony: { ...s.colony, stage: Number(colonia), lastDay: null }, quizDays: { ...s.quizDays, [today]: { ...s.quizDays[today], prova: [most, 0] } } };
      }
      // ?materiali: a few of each material of the Prato Alto in the Zaino (enough for any stage)
      if (q.has('materiali')) this.current = { ...this.current, colony: { ...this.current.colony, mats: Object.fromEntries(MATERIALS.map((m) => [m, 5])) } };
      // ?insetti: a new lot of insects on the lake shores now, even after catching them all
      if (q.has('insetti')) this.current = respawnInsects(this.current);
      // ?natale: the Christmas book now, without waiting for the 24th
      if (q.has('natale')) this.current = giveBook(this.current, 'natale');
    }
  }

  get state(): GameState {
    return this.current;
  }

  set(next: GameState): void {
    this.current = next;
    saveSlot(this.persist, this.slot, next, new Date());
    for (const l of this.listeners) l(next);
  }

  subscribe(l: Listener): () => void {
    this.listeners.add(l);
    l(this.current);
    return () => this.listeners.delete(l);
  }
}

/** The slot that, in development, mirrors her latest game (read only). */
export const MIRROR_SLOT: Slot = 3;

/**
 * Her latest game from the dev server (/__specchio, tools/mirror-plugin.mjs), synchronously: the
 * store is built before anything else. Null when it cannot be read (offline, gh not logged in):
 * the slot keeps the last mirror, still read only.
 */
function fetchMirror(): GameState | null {
  try {
    const xhr = new XMLHttpRequest();
    xhr.open('GET', '/__specchio', false);
    xhr.send();
    if (xhr.status !== 200) {
      console.warn('[specchio] non aggiornato:', xhr.responseText);
      return null;
    }
    return migrate(JSON.parse(xhr.responseText));
  } catch (e) {
    console.warn('[specchio] non aggiornato:', e);
    return null;
  }
}

export const store = new Store();

/** Plays another slot: the game starts again on it (nothing of the current one stays in memory). */
export function switchSlot(n: Slot): void {
  setActiveSlot(browserStore(), n);
  window.location.reload();
}

/** Real time, or ?ora=HH (e.g. ?ora=19) to preview the game at another hour. */
export function now(): Date {
  const d = new Date();
  const forced = new URLSearchParams(window.location.search).get('ora');
  if (forced !== null && /^\d{1,2}$/.test(forced)) d.setHours(Number(forced), 0, 0, 0);
  // dev only: ?data=2026-12-03 to try the advent calendar (and anything else tied to a date)
  const date = DEV_TOOLS ? new URLSearchParams(window.location.search).get('data') : null;
  if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
    const [y, m, dd] = date.split('-').map(Number) as [number, number, number];
    d.setFullYear(y, m - 1, dd);
  }
  return d;
}

/**
 * The current game day as a date (see core/calendar.ts): day-based logic (chores, dirt, events)
 * and the light use this; the official scheda, limited rewards and messages use `now()`.
 */
export function gameNow(): Date {
  return gameNowOf(store.state.calendar);
}

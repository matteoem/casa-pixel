import type { BoatPart } from './boat';
import type { BooksState } from './books';
import type { HomeItem, HomeState } from './home';
import { CHORE_REWARD, levelForXp, schedaReward, type SchedaReward } from './economy';
import { newCalendar, type Calendar } from './calendar';
import type { ChatLogEntry } from './chat';
import type { TreeState } from './ornaments';
import type { ContactId } from './contacts';
import type { Friendship, Visit } from './visits';
import { dayKey } from './time';

/** Everything that is saved. Pure data: every change returns a new object. */
export interface GameState {
  readonly version: number;
  /** this game's code: its file in the online backup (one per game, so a new game never overwrites an old one) */
  readonly saveId: string;
  readonly xp: number;
  readonly coins: number;
  readonly schede: readonly { readonly day: string; readonly errors: number; readonly at: string }[];
  /** day -> chore ids done that day */
  readonly chores: Readonly<Record<string, readonly string[]>>;
  /** message ids already opened in the chat */
  readonly readMessages: readonly string[];
  /** last game day the evening "thought" was shown */
  readonly lastGreetingDay: string | null;
  /** shop: bought item ids, and which poster hangs in which wall spot */
  readonly owned: readonly string[];
  readonly placed: Readonly<Record<string, string>>;
  /** game day of the last rare event (at most one a day) */
  readonly lastEventDay: string | null;
  /** game day of the last rewarded road-signs game */
  readonly lastMinigameDay: string | null;
  /** intro (first launch) and in-game tutorial */
  readonly playerName: string | null;
  readonly introDone: boolean;
  readonly tutorialDone: boolean;
  /** schede done inside the game (the official ones she declares are `schede`) */
  readonly exams: readonly { readonly day: string; readonly errors: number; readonly at: string }[];
  /** game day of the last rewarded in-game scheda */
  readonly lastExamDay: string | null;
  /** quiz answers per day and chapter, [answered, wrong]; only the last STATS_DAYS days are kept */
  readonly quizDays: Readonly<Record<string, Readonly<Record<string, readonly [number, number]>>>>;
  /** dirt spots cleaned today (only today's are kept) */
  readonly dirtCleaned: { readonly day: string; readonly ids: readonly string[] } | null;
  /** cooking minigame: stars earned at the stove (cooking level) and her recipe book */
  readonly cookXp: number;
  readonly cookBook: Readonly<Record<string, { readonly best: number; readonly times: number }>>;
  /** first-time explanations already shown (cooking, in-game scheda, practice…) */
  readonly tipsSeen: readonly string[];
  /** the Christmas lights of the house: twinkling (default), steady, or off */
  readonly lightsMode: 'blink' | 'fixed' | 'off';
  /** the people who come to see her: hearts (points) and gifts brought */
  readonly friends: Partial<Record<ContactId, Friendship>>;
  /** someone here today (game day), at the door or around the house */
  readonly visit: Visit | null;
  /** the last visit (who, which game day): the next one is someone else */
  readonly lastVisit: { readonly day: number; readonly guest: ContactId } | null;
  /** the fridge: fresh ingredients in stock (base ones are always there) */
  readonly pantry: Readonly<Record<string, number>>;
  /** Patentino Delivery: orders today (rewarded only the first few) and in total */
  readonly deliveries: { readonly day: string; readonly count: number } | null;
  readonly deliveriesTotal: number;
  /** features unlocked so far (phone apps, the in-game scheda…): once in, they stay */
  readonly unlocked: readonly string[];
  /** the game's own clock: day number and phase (see calendar.ts) */
  readonly calendar: Calendar;
  /** quiz answers given on the current game day (the "10 quiz" quest) */
  readonly quizCount: { readonly day: number; readonly count: number };
  /** game day of the last phone call to him */
  readonly calledDay: number | null;
  /** practice sessions today (real day): the reward shrinks after the first */
  readonly practiceToday: { readonly day: string; readonly count: number } | null;
  /** recipes unlocked early (a perfect delivery), on top of the cooking level */
  readonly bonusRecipes: readonly string[];
  /** recipe books: pieces found in the lake (and Christmas), casts of the day (core/books.ts) */
  readonly books: BooksState;
  /**
   * the Bestiario (core/bestiary.ts): how many times she caught each species, the biggest one in
   * cm, and the day of the first catch (species caught before records existed have neither)
   */
  readonly bestiary: {
    readonly fish: Readonly<Record<string, number>>;
    readonly records: Readonly<Record<string, number>>;
    readonly firstDay: Readonly<Record<string, string>>;
    /** insects caught, by species (records and first days share the maps above: ids never clash) */
    readonly insects: Readonly<Record<string, number>>;
  };
  /**
   * magic dust pinches (one per insect caught), magic portions (one per trip to the ants' museum),
   * and whether the ant already gave her the first portion (core/magic.ts)
   */
  readonly magic: { readonly dust: number; readonly portions: number; readonly gifted: boolean };
  /** the ants' museum: the creatures the guide ant already presented (core/museum.ts) */
  readonly museum: { readonly shown: readonly string[] };
  /** before 4/12: insects caught in this part of the day. Kept so older saves open; insectField does the job now */
  readonly insectsTaken: { readonly key: string; readonly ids: readonly string[]; /** new lots drawn in this part of the day (dev: ?insetti) */ readonly roll?: number } | null;
  /** the place tracks she has heard in their place (core/placeMusic.ts): then the shop sells them */
  readonly musicHeard: readonly string[];
  /** draws since the last legendary fish / insect (core/draws.ts: at LEGEND_PITY the next is one she misses) */
  readonly pity: { readonly fish: number; readonly insects: number; readonly deep: number; readonly tiny: number };
  /** the insects out on the shores in this part of the game day (core/insects.ts); null: not drawn yet */
  readonly insectField: { readonly key: string; readonly out: readonly { readonly id: string; readonly shore: number }[]; readonly roll?: number } | null;
  /** the Minuscoli out in the Prato Alto in this part of the game day (core/insects.ts, field 'prato'); null: not drawn yet */
  readonly tinyField: { readonly key: string; readonly out: readonly { readonly id: string; readonly shore: number }[]; readonly roll?: number } | null;
  /**
   * The old colony of the Prato Alto (core/colony.ts): the stages rebuilt (0-5), the real day of
   * the last one, the materials she carries (by id) and the material spots she emptied on a real day.
   */
  /**
   * The colony of the Prato Alto (core/colony.ts, core/contest.ts, core/queenShop.ts, core/drop.ts):
   * the stage built and the day of the last one, the materials carried, the places picked today;
   * from 10/12: the guest-room pieces built (ids of content/crafting.ts), the best tier the queen
   * gave and the day she last judged, a free pick from her shop won, the Drop (in the museum,
   * carried by her, on its altar), her shop (the Monday of the week of her last purchase, the pieces
   * ever bought and those bought that week),
   * and whether the portal's twin stands on the Island.
   */
  readonly colony: {
    readonly stage: number;
    readonly lastDay: string | null;
    readonly mats: Readonly<Record<string, number>>;
    readonly picked: { readonly day: string; readonly spots: readonly number[] } | null;
    readonly crafted: readonly string[];
    readonly tier: number;
    readonly judged: string | null;
    readonly freePick: boolean;
    readonly drop: 'museo' | 'portata' | 'altare';
    readonly shop: { readonly week: string | null; readonly bought: readonly string[]; readonly thisWeek: readonly string[] };
    readonly twin: boolean;
  };
  /** strokes of the net used on a real day (core/insects.ts INSECT_NET a day) */
  readonly insectNet: { readonly day: string; readonly count: number } | null;
  /** the ghost of the lake (core/lakeGhost.ts): the groups of lines she heard, the part of the day
   * she last met him, the visits in a row without him, his last spot and his last mood line */
  readonly ghost: { readonly heard: readonly string[]; readonly met: string | null; readonly missed: number; readonly spot: number | null; readonly last: string | null };
  /**
   * The weekend merchant (core/merchant.ts): the weekend (its Saturday) of the tickets counted, how
   * many of each she bought then, and the advent boxes and stars (real days) she recovered from him.
   */
  readonly merchant: { readonly week: string | null; readonly fish: number; readonly net: number; readonly boxes: readonly string[]; readonly stars: readonly string[] };
  /** net tickets kept (from the merchant): each gives 12 more strokes on the day she uses it */
  readonly netTickets: number;
  /**
   * the boat at the pier (core/boat.ts): stages repaired (0-3), the real day of the last one, looked
   * at once; the parts found and not fitted yet, the canal seen (reeds or bridge), the bridge crossed
   * once, the real day of the last progress (idea, part, stage: her hint gets clearer after a while)
   */
  readonly boat: {
    readonly stage: number;
    readonly lastDay: string | null;
    readonly seen: boolean;
    readonly parts: readonly BoatPart[];
    readonly canal: boolean;
    readonly bridge: boolean;
    readonly since: string | null;
  };
  /** the Deep Waters (core/deep.ts): the deep casts of a real day, apart from the lake's 20 */
  readonly deep: {
    readonly casts: { readonly day: string; readonly count: number } | null;
    /** fish escaped in a row in "Giro di lenza" (the name is from "Tira e molla", when it counted broken lines): from two, the next fight has a heart more (core/deep.ts) */
    readonly snaps: number;
  };
  /** dishes in a row made only with the cupboard basics (pasta in bianco): time to shop */
  readonly plainStreak: number;
  /** how she arranged the house (null: the default one, as in the real floor plan) */
  readonly home: HomeState | null;
  /** bought pieces waiting to be unpacked (a parcel each) */
  readonly parcels: readonly HomeItem[];
  /** fabric colours she bought, as '<sprite>:<tint>' */
  readonly tints: readonly string[];
  /** advent boxes opened, as real day keys */
  readonly advent: readonly string[];
  /** chat beyond his daily messages: reactions, quiz answers, chosen replies (chat.ts) */
  readonly chatLog: readonly ChatLogEntry[];
  readonly chatQuiz: Readonly<Record<string, boolean>>;
  /** chat quiz id -> question id (drawn once) */
  readonly chatQuizPick: Readonly<Record<string, string>>;
  readonly chatChoices: Readonly<Record<string, number>>;
  /** real days on which she did the day's 10 quizzes (kept for ever: the streak is computed from it) */
  readonly streakDays: readonly string[];
  /** every quiz answered, in any mode */
  readonly quizTotal: number;
  /** streak milestones (days) whose reward already went out */
  readonly streakRewards: readonly number[];
  /** fishing tickets kept (a streak prize): each gives 20 more casts on the day she uses it */
  readonly fishTickets: number;
  /** real days a joker was given as a prize (the streak counts it from that day) */
  readonly jokerGifts: readonly string[];
  /** fish caught for the day's "Pescare 3 pesci" (game day) */
  readonly questFish: { readonly day: string; readonly n: number } | null;
  /** trophies won, in order */
  readonly trophies: readonly string[];
  /** today's vacuuming (game day): the dusty rooms, fixed when she starts, and what is clean */
  readonly vacuum: VacuumDay | null;
  /** the absence whose spoiled food was already thrown away ("<anchor day>:<level>") */
  readonly spoiledMark: string | null;
  /** the last full day whose stamp she saw land on the Calendar */
  readonly stampSeen: string | null;
  /** every kind of piece (sprite) she ever unpacked, and the ones not looked at yet in Arreda */
  readonly seenPieces: readonly string[];
  readonly newPieces: readonly string[];
  /** the tree to decorate: given, ornaments she has, where they hang, specials collected */
  readonly tree: TreeState;
  /** right answers per quiz chapter, for ever (null: not counted yet; it starts from quizDays) */
  readonly chapterRight: Readonly<Record<string, number>> | null;
}

export interface VacuumDay {
  readonly day: string;
  readonly rooms: readonly string[];
  /** room -> clean tiles ("x,y"); a room done is listed in `done` */
  readonly clean: Readonly<Record<string, readonly string[]>>;
  readonly done: readonly string[];
  /** lost things already found (their ids) */
  readonly found: readonly string[];
}

/** Marks a first-time tip as shown; `first` says whether it is the first time. */
export function markTipSeen(state: GameState, key: string): { state: GameState; first: boolean } {
  if (state.tipsSeen.includes(key)) return { state, first: false };
  return { state: { ...state, tipsSeen: [...state.tipsSeen, key] }, first: true };
}

export function newState(): GameState {
  return { version: 5, saveId: '', xp: 0, coins: 0, schede: [], chores: {}, readMessages: [], lastGreetingDay: null, owned: [], placed: {}, lastEventDay: null, lastMinigameDay: null, playerName: null, introDone: false, tutorialDone: false, exams: [], lastExamDay: null, quizDays: {}, dirtCleaned: null, cookXp: 0, cookBook: {}, tipsSeen: [], pantry: {}, deliveries: null, deliveriesTotal: 0, unlocked: [], calendar: newCalendar(), quizCount: { day: 1, count: 0 }, calledDay: null, practiceToday: null, bonusRecipes: [], plainStreak: 0, home: null, parcels: [], tints: [], advent: [], chatLog: [], chatQuiz: {}, chatQuizPick: {}, chatChoices: {}, streakDays: [], quizTotal: 0, streakRewards: [], fishTickets: 0, jokerGifts: [], questFish: null, trophies: [], vacuum: null, spoiledMark: null, stampSeen: null, seenPieces: [], newPieces: [], chapterRight: null, tree: { given: false, owned: [], placed: [], specials: [] }, lightsMode: 'blink', friends: {}, visit: null, lastVisit: null, books: { pieces: [], casts: null, seen: [], dupes: 0 }, bestiary: { fish: {}, records: {}, firstDay: {}, insects: {} }, magic: { dust: 0, portions: 0, gifted: false }, museum: { shown: [] }, insectsTaken: null, musicHeard: [], pity: { fish: 0, insects: 0, deep: 0, tiny: 0 }, insectField: null, tinyField: null, colony: { stage: 0, lastDay: null, mats: {}, picked: null, crafted: [], tier: 0, judged: null, freePick: false, drop: 'museo', shop: { week: null, bought: [], thisWeek: [] }, twin: false }, insectNet: null, ghost: { heard: [], met: null, missed: 0, spot: null, last: null }, merchant: { week: null, fish: 0, net: 0, boxes: [], stars: [] }, netTickets: 0, boat: { stage: 0, lastDay: null, seen: false, parts: [], canal: false, bridge: false, since: null }, deep: { casts: null, snaps: 0 } };
}

export const MAX_ERRORS = 30;

export interface SchedaResult {
  readonly state: GameState;
  readonly reward: SchedaReward;
  /** the new level, if this scheda made her level up */
  readonly levelUp: number | null;
}

export function applyScheda(state: GameState, errors: number, now: Date): SchedaResult {
  if (!Number.isInteger(errors) || errors < 0 || errors > MAX_ERRORS) throw new Error(`errori non validi: ${errors}`);
  const day = dayKey(now);
  const firstOfDay = !state.schede.some((s) => s.day === day);
  const reward = schedaReward(errors, firstOfDay);
  const before = levelForXp(state.xp);
  const next: GameState = {
    ...state,
    xp: state.xp + reward.xp,
    coins: state.coins + reward.coins,
    schede: [...state.schede, { day, errors, at: now.toISOString() }],
  };
  const after = levelForXp(next.xp);
  return { state: markFullDay(next, day), reward, levelUp: after > before ? after : null };
}

// ---- her own goal of the day (real days) ---------------------------------------------------

/** Quizzes answered on a real day (kept for the last 30 days, see stats.ts). */
export function quizzesOn(state: GameState, day: string): number {
  return Object.values(state.quizDays[day] ?? {}).reduce((n, [answered]) => n + answered, 0);
}

/** A full day: the 10 quizzes and a scheda registered, on the same real day. */
export function isFullDay(state: GameState, day: string): boolean {
  return quizzesOn(state, day) >= QUIZ_GOAL && state.schede.some((s) => s.day === day);
}

/** The small party of a full day: a few coins (the real prize is the streak). */
export const FULL_DAY_COINS = 5;

/** Records the day in `streakDays` once it is full (the days counted before stay as they are). */
export function markFullDay(state: GameState, day: string): GameState {
  if (state.streakDays.includes(day) || !isFullDay(state, day)) return state;
  return { ...state, streakDays: [...state.streakDays, day], coins: state.coins + FULL_DAY_COINS };
}

// ---- daily quests: chosen in quests.ts; here only the reward of a chore ------------------

/** the day's quizzes: 30 since 4/12 (a scheda in the game; she does 55-90 a day) */
export const QUIZ_GOAL = 30;

export interface ChoreResult {
  readonly ok: boolean;
  readonly state: GameState;
}

export function applyChore(state: GameState, choreId: string, now: Date): ChoreResult {
  const day = dayKey(now);
  const done = state.chores[day] ?? [];
  if (done.includes(choreId)) return { ok: false, state };
  return {
    ok: true,
    state: {
      ...state,
      xp: state.xp + CHORE_REWARD.xp,
      coins: state.coins + CHORE_REWARD.coins,
      chores: { ...state.chores, [day]: [...done, choreId] },
    },
  };
}

export function schedeToday(state: GameState, now: Date): number {
  const day = dayKey(now);
  return state.schede.filter((s) => s.day === day).length;
}

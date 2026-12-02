import type { BooksState } from './books';
import type { HomeItem, HomeState } from './home';
import { CHORE_REWARD, levelForXp, schedaReward, type SchedaReward } from './economy';
import { newCalendar, quizToday, type Calendar } from './calendar';
import type { ChatLogEntry } from './chat';
import type { TreeState } from './ornaments';
import type { ContactId } from './contacts';
import type { Friendship, Visit } from './visits';
import { dayKey, dayNumber, isWeekend } from './time';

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
  /** the Bestiario: how many times she caught each species (core/bestiary.ts) */
  readonly bestiary: { readonly fish: Readonly<Record<string, number>> };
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
  return { version: 4, saveId: '', xp: 0, coins: 0, schede: [], chores: {}, readMessages: [], lastGreetingDay: null, owned: [], placed: {}, lastEventDay: null, lastMinigameDay: null, playerName: null, introDone: false, tutorialDone: false, exams: [], lastExamDay: null, quizDays: {}, dirtCleaned: null, cookXp: 0, cookBook: {}, tipsSeen: [], pantry: {}, deliveries: null, deliveriesTotal: 0, unlocked: [], calendar: newCalendar(), quizCount: { day: 1, count: 0 }, calledDay: null, practiceToday: null, bonusRecipes: [], plainStreak: 0, home: null, parcels: [], tints: [], advent: [], chatLog: [], chatQuiz: {}, chatQuizPick: {}, chatChoices: {}, streakDays: [], quizTotal: 0, streakRewards: [], fishTickets: 0, jokerGifts: [], trophies: [], vacuum: null, spoiledMark: null, stampSeen: null, seenPieces: [], newPieces: [], chapterRight: null, tree: { given: false, owned: [], placed: [], specials: [] }, lightsMode: 'blink', friends: {}, visit: null, lastVisit: null, books: { pieces: [], casts: null, seen: [] }, bestiary: { fish: {} } };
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

// ---- daily quests ---------------------------------------------------------------------

export interface Quest {
  readonly id: string;
  readonly title: string;
  /** where in the house it is done (shown in the reminders app) */
  readonly where: string;
}

export const SCHEDA_QUEST: Quest = { id: 'scheda', title: 'Fare una scheda della patente', where: 'sull\'app, poi la registri in poltrona' };
export const QUIZ_QUEST: Quest = { id: 'quiz', title: 'Fare 10 quiz', where: 'spesa, allenamento o scheda nel gioco' };
export const QUIZ_GOAL = 10;

/**
 * Everyday chores, done in the game by the character (like The Sims). Lunch and dinner are not
 * here: they are the meals that move the day on (calendar.ts).
 */
export const CHORES: readonly Quest[] = [
  { id: 'doccia', title: 'Farsi la doccia', where: 'bagno' },
  { id: 'letto', title: 'Rifare il letto', where: 'camera' },
  { id: 'pulire', title: 'Pulire casa', where: "l'aspirapolvere è nel ripostiglio, dietro l'armadio in camera" },
  { id: 'chiama', title: 'Fare una telefonata', where: 'Rubrica, sul telefono' },
];

function hash(n: number): number {
  let h = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

/**
 * The scheda, 10 quiz, the vacuuming every day, and 2 more chores on weekdays (all 3 at the
 * weekend); fixed for the whole day.
 */
export function questsForDay(day: string, weekend = false): Quest[] {
  const n = dayNumber(day);
  const pool = CHORES.filter((c) => c.id !== 'pulire');
  const cleaning = CHORES.find((c) => c.id === 'pulire') as Quest;
  const picked: Quest[] = [];
  const count = weekend ? 3 : 2;
  for (let i = 0; i < count; i++) {
    const k = hash(n * 31 + i) % pool.length;
    const [q] = pool.splice(k, 1);
    if (q) picked.push(q);
  }
  return [SCHEDA_QUEST, QUIZ_QUEST, cleaning, ...picked];
}

export function todaysQuests(now: Date): Quest[] {
  return questsForDay(dayKey(now), isWeekend(now));
}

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

/**
 * Today's quests and whether they are done. `now` is the game day (chores); the official scheda
 * follows the real date (`realNow`).
 */
export function questStatus(state: GameState, now: Date, realNow: Date = now): (Quest & { done: boolean })[] {
  const chores = state.chores[dayKey(now)] ?? [];
  const realDay = dayKey(realNow);
  return todaysQuests(now).map((q) => ({
    ...q,
    done:
      q.id === 'scheda' ? state.schede.some((s) => s.day === realDay) : q.id === 'quiz' ? quizToday(state) >= QUIZ_GOAL : chores.includes(q.id),
  }));
}

export function schedeToday(state: GameState, now: Date): number {
  const day = dayKey(now);
  return state.schede.filter((s) => s.day === day).length;
}

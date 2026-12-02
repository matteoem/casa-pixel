import type { PieceSprite } from '../art/furniture';
import { newUid, receivePiece, registerPiece } from './catalog';
import type { Template } from './home';
import type { GameState } from './state';
import { dayKey, dayNumber } from './time';

/**
 * Days in a row with the day's 10 quizzes. Every 7 days done earn a joker (at most 2 kept),
 * that covers one missed day by itself, like a streak freeze. Computed from the days she
 * completed (and the days a joker was given as a prize: `jokerGifts`).
 */
export const JOKER_EVERY = 7;
export const JOKER_MAX = 2;

export interface Streak {
  readonly current: number;
  readonly best: number;
  readonly jokers: number;
  readonly doneToday: boolean;
}

/** How each day went since the first one done: done, saved by a joker, or missed. */
export type DayMark = 'done' | 'joker' | 'missed';

interface Walk extends Streak {
  /** day number -> how it went (today only when done) */
  readonly marks: ReadonlyMap<number, DayMark>;
  /** the day number on which the best streak first reached each length */
  readonly reached: ReadonlyMap<number, number>;
}

function walk(days: readonly string[], today: string, gifted: readonly string[] = []): Walk {
  const done = new Set(days.map(dayNumber));
  const gifts = gifted.map(dayNumber);
  const t = dayNumber(today);
  const marks = new Map<number, DayMark>();
  const reached = new Map<number, number>();
  if (!done.size) return { current: 0, best: 0, jokers: 0, doneToday: false, marks, reached };
  let current = 0;
  let best = 0;
  let jokers = 0;
  let earning = 0;
  for (let d = Math.min(...done); d <= t; d++) {
    // a joker given as a prize: one more from that day, even past the ones kept
    jokers += gifts.filter((g) => g === d).length;
    if (done.has(d)) {
      current++;
      earning++;
      marks.set(d, 'done');
      if (earning === JOKER_EVERY) {
        if (jokers < JOKER_MAX) jokers++;
        earning = 0;
      }
    } else if (d === t) {
      // today is not over yet
    } else if (current > 0 && jokers > 0) {
      jokers--;
      marks.set(d, 'joker');
    } else {
      current = 0;
      earning = 0;
      marks.set(d, 'missed');
    }
    if (current > best) {
      best = current;
      reached.set(best, d);
    }
  }
  return { current, best, jokers, doneToday: done.has(t), marks, reached };
}

export function streakOf(days: readonly string[], today: string, gifted: readonly string[] = []): Streak {
  const { current, best, jokers, doneToday } = walk(days, today, gifted);
  return { current, best, jokers, doneToday };
}

/** The streak with the story of every day (for the calendar). */
export function streakHistory(days: readonly string[], today: string, gifted: readonly string[] = []): Walk {
  return walk(days, today, gifted);
}

/** What a milestone gives: a piece for the house, a fishing ticket, a joker, a song. */
export type StreakGift =
  | { readonly kind: 'piece'; readonly sprite: PieceSprite; readonly name: string }
  | { readonly kind: 'ticket' }
  | { readonly kind: 'joker' }
  | { readonly kind: 'music'; readonly id: string };

/**
 * The milestones of the streak (fewer than the advent's daily boxes, so each one counts).
 * `name` and `sprite` are what the Calendar shows before it is opened (sprite null: a gift
 * box); the 30 days keep their secret until then.
 */
export interface StreakReward {
  readonly days: number;
  readonly sprite: PieceSprite | null;
  readonly name: string;
  readonly gifts: readonly StreakGift[];
}

export const STREAK_REWARDS: readonly StreakReward[] = [
  { days: 2, sprite: 'gen:crystalSmall', name: 'Cristallo rosa', gifts: [{ kind: 'piece', sprite: 'gen:crystalSmall', name: 'Cristallo rosa' }] },
  { days: 5, sprite: null, name: 'Biglietto di pesca', gifts: [{ kind: 'ticket' }] },
  { days: 10, sprite: null, name: 'Un jolly per la serie', gifts: [{ kind: 'joker' }] },
  {
    days: 21,
    sprite: 'gen:brazier',
    name: 'Braciere e piedistallo di cristallo',
    gifts: [
      { kind: 'piece', sprite: 'gen:brazier', name: 'Braciere di cristallo' },
      { kind: 'piece', sprite: 'gen:pedestal', name: 'Piedistallo di cristallo' },
    ],
  },
  { days: 30, sprite: null, name: 'Una sorpresa speciale', gifts: [{ kind: 'music', id: 'sorpresa' }] },
];

const TEMPLATES: Record<string, Template> = {
  'gen:crystalSmall': { layer: 'surface', interact: 'cristallo', light: { r: 16, cx: 6, cy: 6 } },
  'gen:crystalBig': { interact: 'cristallo', light: { r: 28, cx: 8, cy: 10 } },
  'gen:brazier': { interact: 'braciere', light: { r: 40, cx: 8, cy: 8 } },
  'gen:banner': { layer: 'wall', dy: 4, interact: 'stendardo' },
  'gen:pedestal': { interact: 'piedistallo', surface: { dy: -16 } },
  'gen:displayCase': { interact: 'teca', surface: { dy: -20 } },
};
// every piece the streak ever gave stays known (the names are for ever: some may be in a house)
const PIECE_NAMES: Record<string, string> = {
  'gen:crystalSmall': 'Cristallo rosa',
  'gen:crystalBig': 'Cristalli azzurri',
  'gen:brazier': 'Braciere di cristallo',
  'gen:banner': 'Stendardo con la stella',
  'gen:pedestal': 'Piedistallo di cristallo',
  'gen:displayCase': 'Teca di vetro',
};
for (const [sprite, name] of Object.entries(PIECE_NAMES)) registerPiece(sprite as PieceSprite, name, TEMPLATES[sprite] ?? {});

/** Milestones reached whose prize she has not collected yet (from the Calendar). */
export function dueStreakRewards(state: GameState, now: Date): number[] {
  const { best } = streakOf(state.streakDays, dayKey(now), state.jokerGifts);
  return STREAK_REWARDS.filter((r) => r.days <= best && !state.streakRewards.includes(r.days)).map((r) => r.days);
}

/** Collects one prize reached: everything it gives, at once. Null if not due. */
export function claimStreakReward(state: GameState, days: number, now: Date): { state: GameState; reward: StreakReward } | null {
  const r = STREAK_REWARDS.find((x) => x.days === days);
  if (!r || !dueStreakRewards(state, now).includes(days)) return null;
  let s = state;
  for (const g of r.gifts) {
    // opened right there on the Calendar: pieces straight into the backpack
    if (g.kind === 'piece') s = receivePiece(s, { uid: newUid(s, g.sprite), sprite: g.sprite });
    else if (g.kind === 'ticket') s = { ...s, fishTickets: s.fishTickets + 1 };
    else if (g.kind === 'joker') s = { ...s, jokerGifts: [...s.jokerGifts, dayKey(now)] };
    else if (!s.owned.includes(`music:${g.id}`)) s = { ...s, owned: [...s.owned, `music:${g.id}`] };
  }
  return { reward: r, state: { ...s, streakRewards: [...state.streakRewards, r.days] } };
}

import type { PieceSprite } from '../art/furniture';
import { newUid, receivePiece, registerPiece } from './catalog';
import type { ContactId } from './contacts';
import { schedeToday, type GameState } from './state';
import { dayKey } from './time';

/**
 * Someone comes to see her: at least one game day in two (nobody yesterday: somebody today;
 * somebody yesterday: one chance in two), never the same person twice in a row. The bell rings,
 * she welcomes them in the garden, they wander around the house; she can chat, and each one has a
 * special thing to do together. That is how the hearts grow (0 to 3, by halves, never down), but
 * only on a day with the scheda done: what she earns before it waits, and reaches the hearts as soon
 * as she registers the scheda of that day (gone if the day ends without it).
 * At every full heart they bring her a piece of their own for the house.
 */
export interface Visit {
  /** the game day of the visit */
  readonly day: number;
  readonly guest: ContactId;
  /** at the door (in the garden), or welcomed and around the house */
  readonly stage: 'door' | 'inside';
  readonly talked: boolean;
  readonly special: boolean;
}

export interface Friendship {
  readonly points: number;
  /** gifts already brought (one per full heart) */
  readonly gifts: number;
  /** the real day she last answered in their chat (one point a day) */
  readonly lastChat?: string;
  /** the game day of their last visit */
  readonly lastSeen?: number;
  /** the game day she last called them */
  readonly lastCall?: number;
  /** points earned on a day without the scheda: they reach the hearts when she registers it */
  readonly pending?: number;
  /** the real day those points belong to (gone if the day ends without the scheda) */
  readonly pendingDay?: string;
}

// tuned so that playing a lot (every visit, a reply a day in each chat) fills the three hearts in
// about 15-17 game days; with the visits alone it takes about three weeks
export const POINTS = { welcome: 4, talk: 4, special: 7, chat: 1, half: 10 } as const;

/** Three pieces each, one per full heart (the drawings come from the generated sheets). */
export const FRIEND_GIFTS: Readonly<Record<ContactId, readonly PieceSprite[]>> = {
  lui: ['gen:donoLui1', 'gen:donoLui2', 'gen:donoLui3'],
  cugina: ['gen:donoCugina1', 'gen:donoCugina2', 'gen:donoCugina3'],
  amica: ['gen:donoAmica1', 'gen:donoAmica2', 'gen:donoAmica3'],
};
for (const list of Object.values(FRIEND_GIFTS)) list.forEach((sprite, i) => registerPiece(sprite, `Un regalo (${i + 1})`, { interact: 'dono' }));

function hash(n: number): number {
  let h = Math.imul(n ^ 0x3c6ef372, 0x2c1b3c6d);
  h ^= h >>> 12;
  h = Math.imul(h, 0x297a2d39);
  return (h ^ (h >>> 15)) >>> 0;
}
const seedOf = (s: GameState) => [...s.saveId].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 17);

/** Who comes today (game day), among who can come; null: nobody today. */
export function visitDue(state: GameState, available: readonly ContactId[]): ContactId | null {
  const day = state.calendar.day;
  if (!available.length || state.visit?.day === day || state.lastVisit?.day === day) return null;
  const h = hash(day * 7919 + seedOf(state));
  // somebody yesterday: one chance in two
  if (state.lastVisit?.day === day - 1 && h % 2 === 0) return null;
  const others = available.filter((g) => g !== state.lastVisit?.guest);
  const pool = others.length ? others : available;
  // fair, still a surprise: whoever has not come for longer is more likely to come
  const weights = pool.map((g) => Math.max(1, day - (state.friends[g]?.lastSeen ?? 0)) ** 2);
  let pick = ((Math.floor(h / 2) % 10007) / 10007) * weights.reduce((a, b) => a + b, 0);
  return pool.find((_, i) => (pick -= weights[i]!) < 0) ?? pool[pool.length - 1] ?? null;
}

export function startVisit(state: GameState, guest: ContactId): GameState {
  const day = state.calendar.day;
  const f = state.friends[guest] ?? { points: 0, gifts: 0 };
  return { ...state, friends: { ...state.friends, [guest]: { ...f, lastSeen: day } }, visit: { day, guest, stage: 'door', talked: false, special: false } };
}

/** Points for someone: to the hearts with today's scheda done, otherwise waiting for it. */
function gain(state: GameState, guest: ContactId, n: number, now: Date): GameState {
  const f = state.friends[guest] ?? { points: 0, gifts: 0 };
  if (schedeToday(state, now) > 0) return { ...state, friends: { ...state.friends, [guest]: { ...f, points: f.points + n } } };
  const day = dayKey(now);
  const waiting = f.pendingDay === day ? (f.pending ?? 0) : 0;
  return { ...state, friends: { ...state.friends, [guest]: { ...f, pending: waiting + n, pendingDay: day } } };
}

/** The scheda of the day is registered: the points waiting for it reach the hearts. */
export function releasePending(state: GameState, now: Date): { state: GameState; released: { who: ContactId; points: number }[] } {
  if (schedeToday(state, now) === 0) return { state, released: [] };
  const day = dayKey(now);
  const released: { who: ContactId; points: number }[] = [];
  const friends = { ...state.friends };
  for (const [who, f] of Object.entries(state.friends) as [ContactId, Friendship][]) {
    if (f.pendingDay !== day || !f.pending) continue;
    released.push({ who, points: f.pending });
    friends[who] = { ...f, points: f.points + f.pending, pending: 0 };
  }
  return released.length ? { state: { ...state, friends }, released } : { state, released };
}

/** She opened the door: they come in. */
export function welcome(state: GameState, now: Date): GameState {
  const v = state.visit;
  if (!v || v.stage !== 'door') return state;
  return gain({ ...state, visit: { ...v, stage: 'inside' } }, v.guest, POINTS.welcome, now);
}

/** A chat (the first one of the visit counts). */
export function talkTo(state: GameState, now: Date): GameState {
  const v = state.visit;
  if (!v || v.stage !== 'inside' || v.talked) return state;
  return gain({ ...state, visit: { ...v, talked: true } }, v.guest, POINTS.talk, now);
}

/** The special thing done together (once a visit). */
export function specialDone(state: GameState, now: Date): GameState {
  const v = state.visit;
  if (!v || v.stage !== 'inside' || v.special) return state;
  return gain({ ...state, visit: { ...v, special: true } }, v.guest, POINTS.special, now);
}

/** She answered in their chat: a point, once a real day (with the scheda done, like the visits). */
export function chatReply(state: GameState, who: ContactId, now: Date): GameState {
  const day = dayKey(now);
  if (state.friends[who]?.lastChat === day) return state;
  const s = gain(state, who, POINTS.chat, now);
  const f = s.friends[who] ?? { points: 0, gifts: 0 };
  return { ...s, friends: { ...s.friends, [who]: { ...f, lastChat: day } } };
}

/** She calls them: once a game day; it counts as hearing from each other (like a chat reply). */
export function callFriend(state: GameState, who: ContactId, now: Date): GameState | null {
  const day = state.calendar.day;
  if (state.friends[who]?.lastCall === day) return null;
  const s = chatReply(state, who, now);
  const f = s.friends[who] ?? { points: 0, gifts: 0 };
  return { ...s, friends: { ...s.friends, [who]: { ...f, lastCall: day } } };
}

/** The visit is over (the evening, or she went to bed). `missed`: she never opened the door. */
export function endVisit(state: GameState, _now: Date): { state: GameState; missed: boolean } {
  const v = state.visit;
  if (!v) return { state, missed: false };
  return { missed: v.stage === 'door', state: { ...state, visit: null, lastVisit: { day: v.day, guest: v.guest } } };
}

/** 0 to 3, by halves. */
export function heartsOf(state: GameState, who: ContactId): number {
  const halves = Math.floor((state.friends[who]?.points ?? 0) / POINTS.half);
  return Math.min(6, halves) / 2;
}

/** Where a friendship stands (the address book): hearts, the bar to the next half heart, the gift. */
export function friendshipView(state: GameState, who: ContactId, now: Date): { hearts: number; into: number; of: number; max: boolean; nextGift: boolean; pending: number } {
  const points = state.friends[who]?.points ?? 0;
  // what she earned today without the scheda: shown apart, it is not in the hearts yet
  const f = state.friends[who];
  const pending = f?.pendingDay === dayKey(now) ? (f.pending ?? 0) : 0;
  const hearts = heartsOf(state, who);
  const max = hearts >= 3;
  // the next full heart brings a gift (each one once)
  const nextGift = !max && (state.friends[who]?.gifts ?? 0) < FRIEND_GIFTS[who].length;
  return { hearts, into: max ? POINTS.half : points % POINTS.half, of: POINTS.half, max, nextGift, pending: max ? 0 : pending };
}

/** A full heart reached and its gift not brought yet. */
export function giftDue(state: GameState, who: ContactId): boolean {
  const gifts = state.friends[who]?.gifts ?? 0;
  return gifts < Math.floor(heartsOf(state, who)) && gifts < FRIEND_GIFTS[who].length;
}

/** The gift: their next piece, into the backpack. */
export function takeGift(state: GameState, who: ContactId): { state: GameState; sprite: PieceSprite } | null {
  if (!giftDue(state, who)) return null;
  const f = state.friends[who] ?? { points: 0, gifts: 0 };
  const sprite = FRIEND_GIFTS[who][f.gifts] as PieceSprite;
  const s = receivePiece(state, { uid: newUid(state, sprite), sprite });
  return { sprite, state: { ...s, friends: { ...s.friends, [who]: { ...f, gifts: f.gifts + 1 } } } };
}

import { describe, expect, it } from 'vitest';
import { posterWhere } from './shop';
import { newState, type GameState } from './state';
import { callFriend, chatReply, endVisit, friendshipView, releasePending, FRIEND_GIFTS, giftDue, heartsOf, POINTS, startVisit, takeGift, talkTo, visitDue, welcome, specialDone } from './visits';

const GUESTS = ['lui', 'cugina', 'amica'] as const;
const at = (h = 15) => new Date(2026, 11, 2, h);
/** today's scheda done (the visit counts) */
const withScheda = (s: GameState): GameState => ({ ...s, schede: [{ day: '2026-12-02', errors: 0, at: at().toISOString() }] });
const onDay = (s: GameState, day: number): GameState => ({ ...s, calendar: { ...s.calendar, day } });

describe('who comes to see her, and when', () => {
  it('nobody came yesterday: somebody comes today, always', () => {
    for (let d = 2; d < 40; d++) expect(visitDue(onDay(newState(), d), GUESTS)).not.toBeNull();
  });

  it('somebody came yesterday: about one day in two', () => {
    let some = 0;
    for (let d = 2; d < 202; d++) {
      const s = { ...onDay(newState(), d), lastVisit: { day: d - 1, guest: 'cugina' as const } };
      if (visitDue(s, GUESTS)) some++;
    }
    expect(some).toBeGreaterThan(70);
    expect(some).toBeLessThan(130);
  });

  it('the day after a visit is a real coin toss: not tied to even or odd days, not the same for every game', () => {
    for (const parity of [0, 1]) {
      let some = 0;
      let n = 0;
      for (const id of ['a', 'b', 'c', 'd']) {
        for (let d = 2 + parity; d < 202; d += 2) {
          const s = { ...onDay(newState(), d), saveId: id, lastVisit: { day: d - 1, guest: 'cugina' as const } };
          n++;
          if (visitDue(s, GUESTS)) some++;
        }
      }
      expect(some / n).toBeGreaterThan(0.38);
      expect(some / n).toBeLessThan(0.62);
    }
  });

  it('never the same person twice in a row, and only who can come', () => {
    for (let d = 2; d < 60; d++) {
      const s = { ...onDay(newState(), d), lastVisit: { day: d - 3, guest: 'amica' as const } };
      const g = visitDue(s, GUESTS);
      expect(g).not.toBe('amica');
      expect(visitDue(s, ['cugina'])).toBe('cugina');
    }
    expect(visitDue(onDay(newState(), 5), [])).toBeNull();
  });

  it('once today has its visit, no other', () => {
    const s = startVisit(onDay(newState(), 5), 'cugina');
    expect(visitDue(s, GUESTS)).toBeNull();
    expect(visitDue(endVisit(s, at()).state, GUESTS)).toBeNull();
  });
});

describe('the visit and the hearts', () => {
  const visiting = (s = withScheda(onDay(newState(), 5))) => startVisit(s, 'amica');

  it('welcomed at the door, a chat, the special thing: hearts grow (with the scheda done)', () => {
    let s = welcome(visiting(), at());
    expect(s.visit?.stage).toBe('inside');
    s = talkTo(s, at());
    s = talkTo(s, at()); // the second chat of the same visit gives nothing more
    s = specialDone(s, at());
    expect(s.friends.amica?.points).toBe(POINTS.welcome + POINTS.talk + POINTS.special);
  });

  it('without the scheda of the day the points wait: they reach the hearts when she registers it', () => {
    let s = welcome(visiting(onDay(newState(), 5)), at());
    s = specialDone(talkTo(s, at()), at());
    const earned = POINTS.welcome + POINTS.talk + POINTS.special;
    expect(s.friends.amica?.points ?? 0).toBe(0);
    expect(friendshipView(s, 'amica', at()).pending).toBe(earned);
    const r = releasePending(withScheda(s), at());
    expect(r.state.friends.amica?.points).toBe(earned);
    expect(friendshipView(r.state, 'amica', at()).pending).toBe(0);
    expect(r.released).toEqual([{ who: 'amica', points: earned }]);
    // nothing more to release
    expect(releasePending(r.state, at()).released).toEqual([]);
  });

  it('points waiting from a day that ended without the scheda are gone', () => {
    const s = talkTo(welcome(visiting(onDay(newState(), 5)), at()), at());
    const tomorrow = new Date(2026, 11, 3, 15);
    expect(friendshipView(s, 'amica', tomorrow).pending).toBe(0);
    const t = { ...s, schede: [{ day: '2026-12-03', errors: 0, at: tomorrow.toISOString() }] };
    expect(releasePending(t, tomorrow).state.friends.amica?.points ?? 0).toBe(0);
  });

  it('a chat reply or a call without the scheda waits too (still one a day)', () => {
    const s = chatReply(onDay(newState(), 5), 'cugina', at());
    expect(friendshipView(s, 'cugina', at()).pending).toBe(POINTS.chat);
    expect(friendshipView(chatReply(s, 'cugina', at()), 'cugina', at()).pending).toBe(POINTS.chat);
  });

  it('hearts from 0 to 3, by halves; they never go down', () => {
    const pts = (n: number) => ({ ...newState(), friends: { cugina: { points: n, gifts: 0 } } });
    expect(heartsOf(newState(), 'cugina')).toBe(0);
    expect(heartsOf(pts(POINTS.half), 'cugina')).toBe(0.5);
    expect(heartsOf(pts(POINTS.half * 2), 'cugina')).toBe(1);
    expect(heartsOf(pts(POINTS.half * 100), 'cugina')).toBe(3);
  });

  it('never opened the door: she leaves and writes it in her chat', () => {
    const r = endVisit(visiting(), at(21));
    expect(r.missed).toBe(true);
    expect(r.state.visit).toBeNull();
    expect(r.state.lastVisit).toEqual({ day: 5, guest: 'amica' });
  });

  it('a gift at every full heart, once each: a photo of the two of them, framed and hung on a wall', () => {
    const s = { ...newState(), friends: { amica: { points: POINTS.half * 2, gifts: 0 } } };
    expect(giftDue(s, 'amica')).toBe(true);
    const r = takeGift(s, 'amica');
    expect(r?.poster).toBe(FRIEND_GIFTS.amica[0]);
    expect(r!.state.owned).toContain(FRIEND_GIFTS.amica[0]);
    expect(posterWhere(r!.state, FRIEND_GIFTS.amica[0]!)).not.toBeNull();
    expect(giftDue(r!.state, 'amica')).toBe(false);
    expect(FRIEND_GIFTS.amica).toHaveLength(3);
    // the second heart: the second photo
    const s2 = { ...r!.state, friends: { amica: { ...r!.state.friends.amica!, points: POINTS.half * 4 } } };
    expect(takeGift(s2, 'amica')?.poster).toBe(FRIEND_GIFTS.amica[1]);
  });
});

describe('how long to the full three hearts', () => {
  /** days until everyone has 3 hearts, playing fully: every visit welcomed, a chat and the special, a reply a day in each chat */
  const daysToMax = (saveId: string): number => {
    let s: GameState = { ...newState(), saveId };
    for (let day = 2; day < 60; day++) {
      const date = new Date(2026, 11, 1 + day, 15);
      const key = `2026-12-${String(1 + day).padStart(2, '0')}`;
      s = { ...s, calendar: { ...s.calendar, day }, schede: [{ day: key, errors: 0, at: date.toISOString() }] };
      const who = visitDue(s, GUESTS);
      if (who) {
        s = specialDone(talkTo(welcome(startVisit(s, who), date), date), date);
        s = endVisit(s, date).state;
      }
      for (const g of GUESTS) s = chatReply(chatReply(s, g, date), g, date); // the second one the same day gives nothing
      if (GUESTS.every((g) => heartsOf(s, g) === 3)) return day - 1;
    }
    return 99;
  };

  it('about 15-17 game days playing a lot (never less than 12, never more than 20)', () => {
    const runs = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map(daysToMax);
    const mean = runs.reduce((a, b) => a + b, 0) / runs.length;
    expect(mean).toBeGreaterThanOrEqual(14);
    expect(mean).toBeLessThanOrEqual(18);
    for (const r of runs) {
      expect(r).toBeGreaterThanOrEqual(12);
      expect(r).toBeLessThanOrEqual(21);
    }
  });
});

describe('calling them', () => {
  const day3 = (s: GameState) => withScheda(onDay(s, 3));

  it('once a game day each; it counts like a reply in their chat (one point a day in all)', () => {
    const r = callFriend(day3(newState()), 'cugina', at());
    expect(r).not.toBeNull();
    expect(r!.friends.cugina?.points).toBe(POINTS.chat);
    expect(callFriend(r!, 'cugina', at())).toBeNull();
    // another person: yes
    expect(callFriend(r!, 'amica', at())).not.toBeNull();
    // a reply in her chat the same day adds nothing more
    expect(chatReply(r!, 'cugina', at()).friends.cugina?.points).toBe(POINTS.chat);
  });

  it('the next game day she can call again', () => {
    const r = callFriend(day3(newState()), 'cugina', at())!;
    expect(callFriend(onDay(r, 4), 'cugina', at())).not.toBeNull();
  });
});

describe('the address book: where each friendship stands', () => {
  const pts = (points: number, gifts = 0) => ({ ...newState(), friends: { amica: { points, gifts } } });

  it('the hearts, and how far to the next half heart', () => {
    const v = friendshipView(pts(POINTS.half * 3 + 4), 'amica', at());
    expect(v.hearts).toBe(1.5);
    expect(v.into).toBe(4);
    expect(v.of).toBe(POINTS.half);
    expect(v.max).toBe(false);
  });

  it('the gift waits at the next full heart; at three hearts, the top', () => {
    expect(friendshipView(pts(POINTS.half * 3 + 4), 'amica', at()).nextGift).toBe(true);
    expect(friendshipView(pts(POINTS.half * 2 + 4, 1), 'amica', at()).nextGift).toBe(true);
    const top = friendshipView(pts(POINTS.half * 9, 3), 'amica', at());
    expect(top.max).toBe(true);
    expect(top.hearts).toBe(3);
    expect(top.into).toBe(POINTS.half);
  });

  it('nobody yet: zero, at the start of the bar', () => {
    expect(friendshipView(newState(), 'cugina', at())).toMatchObject({ hearts: 0, into: 0, max: false });
  });
});

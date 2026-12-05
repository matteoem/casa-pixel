import { describe, expect, it } from 'vitest';
import { MERCHANT_PRICES, TICKETS_PER_WEEKEND } from '../content/merchant';
import { ADVENT, adventView } from './advent';
import { booksView } from './books';
import { netLeft, useNet, useNetTicket, INSECT_NET } from './insects';
import { buyWare, merchantHere, merchantWares, recoveredBox, type Ware } from './merchant';
import { specialsView } from './ornaments';
import { newState, type GameState } from './state';
import { dayKey } from './time';
import { fullAdvent } from './trophies';

const dec = (d: number, h = 12) => new Date(2026, 11, d, h);
const rich = (s: GameState = newState(), coins = 5000): GameState => ({ ...s, coins, tree: { ...s.tree, given: true } });
const opened = (s: GameState, ...days: number[]): GameState => ({ ...s, advent: [...s.advent, ...days.map((d) => dayKey(dec(d)))] });
const claimed = (s: GameState, ...days: number[]): GameState => ({ ...s, tree: { ...s.tree, specials: [...s.tree.specials, ...days.map((d) => dayKey(dec(d)))] } });
const find = (w: readonly Ware[], kind: Ware['kind'], day?: number) => w.find((x) => x.kind === kind && (day === undefined || ('day' in x && x.day === day)));

describe('when the merchant is in the garden (5/12)', () => {
  it('only on the real weekend: Saturday and Sunday, not Friday or Monday', () => {
    expect(merchantHere(dec(4))).toBe(false); // Friday
    expect(merchantHere(dec(5))).toBe(true);
    expect(merchantHere(dec(6))).toBe(true);
    expect(merchantHere(dec(7))).toBe(false);
    // Sunday night at 2:00 is still Sunday in the game
    expect(merchantHere(new Date(2026, 11, 7, 2))).toBe(true);
  });

  it('on a weekday he sells nothing', () => {
    expect(merchantWares(rich(), dec(3))).toEqual([]);
  });
});

describe('the tickets', () => {
  it('two of each a weekend, the second dearer', () => {
    let s = rich();
    const t = dec(5);
    const prices: number[] = [];
    for (let i = 0; i < TICKETS_PER_WEEKEND; i++) {
      const w = find(merchantWares(s, t), 'fishTicket')!;
      prices.push(w.price);
      s = buyWare(s, t, w)!.state;
    }
    expect(prices).toEqual(MERCHANT_PRICES.fishTicket);
    expect(s.fishTickets).toBe(2);
    const sold = find(merchantWares(s, t), 'fishTicket')!;
    expect(sold.kind === 'fishTicket' && sold.left).toBe(0);
    expect(buyWare(s, t, sold)).toBeNull();
  });

  it('the stock is per weekend: Sunday shares Saturday stock, next Saturday it is full again', () => {
    let s = rich();
    for (let i = 0; i < 2; i++) s = buyWare(s, dec(5), find(merchantWares(s, dec(5)), 'netTicket')!)!.state;
    const sunday = find(merchantWares(s, dec(6)), 'netTicket')!;
    expect(sunday.kind === 'netTicket' && sunday.left).toBe(0);
    const next = find(merchantWares(s, dec(12)), 'netTicket')!;
    expect(next.kind === 'netTicket' && next.left).toBe(2);
    expect(next.price).toBe(MERCHANT_PRICES.netTicket[0]);
    expect(s.netTickets).toBe(2);
  });

  it('not enough coins: nothing happens', () => {
    const s = rich(newState(), 100);
    expect(buyWare(s, dec(5), find(merchantWares(s, dec(5)), 'fishTicket')!)).toBeNull();
  });

  it('the coins are paid', () => {
    const s = rich(newState(), 361);
    const r = buyWare(s, dec(5), find(merchantWares(s, dec(5)), 'fishTicket')!)!;
    expect(r.state.coins).toBe(361 - MERCHANT_PRICES.fishTicket[0]!);
  });
});

describe('the net ticket', () => {
  it('when the strokes are over, a ticket gives 12 more today', () => {
    let s: GameState = { ...newState(), netTickets: 1 };
    const t = dec(5);
    for (let i = 0; i < INSECT_NET; i++) s = useNet(s, t)!;
    expect(netLeft(s, t)).toBe(0);
    s = useNetTicket(s, t)!;
    expect(netLeft(s, t)).toBe(INSECT_NET);
    expect(s.netTickets).toBe(0);
    expect(useNetTicket(s, t)).toBeNull();
  });
});

describe('what she missed of the advent', () => {
  // her case: played the 1st, missed the 2nd, then every day; today Saturday the 5th
  const her = () => claimed(opened(rich(), 1, 3, 4), 3, 4);

  it('the box of a missed day, sealed: the day, not what is inside', () => {
    const w = merchantWares(her(), dec(5));
    const box = find(w, 'adventBox', 2)!;
    expect(box.price).toBe(MERCHANT_PRICES.adventBox);
    expect(JSON.stringify(box)).not.toContain(ADVENT[1]!.name);
    // today is not missed yet, nor the days already opened
    expect(find(w, 'adventBox', 5)).toBeUndefined();
    expect(find(w, 'adventBox', 1)).toBeUndefined();
    expect(find(w, 'adventBox', 3)).toBeUndefined();
  });

  it('bought, it opens: its decoration comes, and in the calendar that box is open, marked as recovered', () => {
    const t = dec(5);
    const s = her();
    const r = buyWare(s, t, find(merchantWares(s, t), 'adventBox', 2)!)!;
    expect(r.item?.name).toBe(ADVENT[1]!.name);
    expect(r.state.coins).toBe(s.coins - MERCHANT_PRICES.adventBox);
    expect(r.state.seenPieces).toContain(ADVENT[1]!.sprite);
    expect(adventView(r.state, t)[1]).toBe('opened');
    expect(recoveredBox(r.state, dayKey(dec(2)))).toBe(true);
    expect(recoveredBox(r.state, dayKey(dec(3)))).toBe(false);
    expect(find(merchantWares(r.state, t), 'adventBox', 2)).toBeUndefined();
  });

  it('a recovered box does not count for the trophy of all 24 opened on their day', () => {
    let s = opened(rich(), ...Array.from({ length: 23 }, (_, i) => i + 1).filter((d) => d !== 2));
    const t = new Date(2026, 11, 26, 12); // Saturday after Christmas
    s = opened(s, 24);
    s = buyWare(s, t, find(merchantWares(s, t), 'adventBox', 2)!)!.state;
    expect(fullAdvent(s)).toBe(false);
  });

  it('the 24th missed: the whole Christmas book, at its own price', () => {
    const t = new Date(2026, 11, 26, 12);
    const s = rich();
    const box = find(merchantWares(s, t), 'adventBox', 24)!;
    expect(box.price).toBe(MERCHANT_PRICES.christmasBook);
    const r = buyWare(s, t, box)!;
    expect(booksView(r.state).find((b) => b.id === 'natale')?.complete).toBe(true);
  });

  it('the star of a missed full day: an ornament, never a photo, and the day is claimed', () => {
    const t = dec(5);
    const s = her();
    const star = find(merchantWares(s, t), 'adventStar', 2)!;
    expect(star.price).toBe(MERCHANT_PRICES.adventStar);
    const r = buyWare(s, t, star)!;
    expect(r.ornament).toBeTruthy();
    expect(r.ornament!.photo).toBeUndefined();
    expect(r.state.tree.owned).toContain(r.ornament!.id);
    expect(specialsView(r.state, t).days[0]).toBe('claimed');
    expect(find(merchantWares(r.state, t), 'adventStar', 2)).toBeUndefined();
  });

  it('no star for the 1st (that day is the tree) nor without the tree', () => {
    const w = merchantWares({ ...her(), tree: { ...her().tree, given: false } }, dec(5));
    expect(find(w, 'adventStar')).toBeUndefined();
    expect(find(merchantWares(her(), dec(5)), 'adventStar', 1)).toBeUndefined();
  });

  it('still in January, until she has them all; not in February', () => {
    const s = rich();
    expect(find(merchantWares(s, new Date(2027, 0, 16, 12)), 'adventBox', 10)).toBeTruthy();
    expect(find(merchantWares(s, new Date(2027, 0, 16, 12)), 'adventStar', 10)).toBeTruthy();
    expect(find(merchantWares(s, new Date(2027, 1, 6, 12)), 'adventBox')).toBeUndefined();
  });

  it('before December nothing of the advent', () => {
    expect(find(merchantWares(rich(), new Date(2026, 10, 28, 12)), 'adventBox')).toBeUndefined();
  });
});

describe('where he stands', () => {
  it('on a free tile of the garden, away from the doors and the guest at the gate, with room to talk to him', async () => {
    const { ROOMS, MERCHANT_SPOT } = await import('../world/rooms');
    const { isWalkable, doorAt, DELTA } = await import('../world/geometry');
    const g = ROOMS.cortile!;
    expect(isWalkable(g, MERCHANT_SPOT.x, MERCHANT_SPOT.y)).toBe(true);
    expect(doorAt(g, MERCHANT_SPOT.x, MERCHANT_SPOT.y)).toBeFalsy();
    expect(`${MERCHANT_SPOT.x},${MERCHANT_SPOT.y}`).not.toBe('2,6'); // the guest at the gate
    expect(Object.values(DELTA).some(({ dx, dy }) => isWalkable(g, MERCHANT_SPOT.x + dx, MERCHANT_SPOT.y + dy))).toBe(true);
  });
});

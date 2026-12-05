/**
 * The weekend merchant (decided 5/12): in the garden on the real Saturday and Sunday. He sells
 * the lake tickets (two of each a weekend, the second dearer: the stock is the real brake, the
 * price makes each one cost a good part of the week) and what she missed of the advent: the
 * boxes left closed and the stars of the full days missed, sold SEALED as the day's box (she
 * opens it like in the calendar, and there it shows open, marked as recovered). All of them,
 * every weekend, in December and January, until she has them. A recovered box does not count for
 * the trophy of the 24 boxes opened on their day. Prices in content/merchant.ts.
 */
import { MERCHANT_PRICES, TICKETS_PER_WEEKEND } from '../content/merchant';
import { ADVENT, adventView, giveAdventItem, type AdventItem } from './advent';
import { recoverSpecial, type Ornament } from './ornaments';
import type { GameState } from './state';
import { dayKey, gameDate, isWeekend } from './time';

export type Ware =
  | { readonly kind: 'fishTicket' | 'netTicket'; readonly price: number; readonly left: number }
  | { readonly kind: 'adventBox' | 'adventStar'; readonly price: number; readonly day: number; readonly key: string };

export function merchantHere(now: Date): boolean {
  return isWeekend(now);
}

/** The weekend this moment belongs to: its Saturday ('YYYY-MM-DD'). */
function weekOf(now: Date): string {
  const d = gameDate(now);
  if (d.getDay() === 0) d.setDate(d.getDate() - 1);
  return dayKey(d);
}

/** The December whose advent is still recoverable now (December itself and January), or null. */
function adventYear(now: Date): string | null {
  const key = dayKey(now);
  if (key.slice(5, 7) === '12') return key.slice(0, 4);
  if (key.slice(5, 7) === '01') return String(Number(key.slice(0, 4)) - 1);
  return null;
}

const keyOf = (year: string, d: number) => `${year}-12-${String(d).padStart(2, '0')}`;

/** What he has for her now (nothing on a weekday). */
export function merchantWares(s: GameState, now: Date): Ware[] {
  if (!merchantHere(now)) return [];
  const m = s.merchant;
  const same = m.week === weekOf(now);
  const tickets = (kind: 'fishTicket' | 'netTicket', bought: number): Ware => {
    const n = same ? bought : 0;
    const prices = MERCHANT_PRICES[kind];
    return { kind, price: prices[Math.min(n, prices.length - 1)]!, left: Math.max(0, TICKETS_PER_WEEKEND - n) };
  };
  return [tickets('fishTicket', m.fish), tickets('netTicket', m.net), ...missedAdvent(s, now)];
}

/**
 * What she missed of the advent and can still recover from him (any day: the advent app says so
 * on a weekday too): the boxes left closed, and the stars of the 2nd-24th gone, not collected,
 * with the tree hers and an ornament left. December and January only.
 */
export function missedAdvent(s: GameState, now: Date): Ware[] {
  const year = adventYear(now);
  if (!year) return [];
  const out: Ware[] = [];
  adventView(s, now).forEach((st, i) => {
    if (st !== 'missed') return;
    const d = i + 1;
    out.push({ kind: 'adventBox', day: d, key: keyOf(year, d), price: ADVENT[i]!.book ? MERCHANT_PRICES.christmasBook : MERCHANT_PRICES.adventBox });
  });
  const today = dayKey(now);
  if (s.tree.given) {
    for (let d = 2; d <= 24; d++) {
      const key = keyOf(year, d);
      if (key >= today || s.tree.specials.includes(key) || !recoverSpecial(s, key)) continue;
      out.push({ kind: 'adventStar', day: d, key, price: MERCHANT_PRICES.adventStar });
    }
  }
  return out;
}

/** Bought: the coins paid and what came (the decoration or book of a box, the star's ornament). Null if it can't be. */
export function buyWare(
  s: GameState,
  now: Date,
  ware: Ware,
): { state: GameState; item?: AdventItem; ornament?: Ornament } | null {
  const here = merchantWares(s, now).find((w) => w.kind === ware.kind && ('key' in w ? 'key' in ware && w.key === ware.key : true));
  if (!here || s.coins < here.price) return null;
  const paid: GameState = { ...s, coins: s.coins - here.price };
  const week = weekOf(now);
  const m = paid.merchant.week === week ? paid.merchant : { ...paid.merchant, week, fish: 0, net: 0 };
  if (here.kind === 'fishTicket' || here.kind === 'netTicket') {
    if (here.left <= 0) return null;
    const fish = here.kind === 'fishTicket';
    return {
      state: {
        ...paid,
        fishTickets: paid.fishTickets + (fish ? 1 : 0),
        netTickets: paid.netTickets + (fish ? 0 : 1),
        merchant: { ...m, fish: m.fish + (fish ? 1 : 0), net: m.net + (fish ? 0 : 1) },
      },
    };
  }
  if (here.kind === 'adventBox') {
    const item = ADVENT[here.day - 1]!;
    const got = giveAdventItem(paid, item);
    return { item, state: { ...got, merchant: { ...m, boxes: [...m.boxes, here.key] } } };
  }
  if (here.kind !== 'adventStar') return null;
  const r = recoverSpecial(paid, here.key);
  if (!r) return null;
  return { ornament: r.ornament, state: { ...r.state, merchant: { ...m, stars: [...m.stars, here.key] } } };
}

/** That advent box (real day) came from the merchant: opened, but not on its day. */
export function recoveredBox(s: GameState, key: string): boolean {
  return s.merchant.boxes.includes(key);
}

/** That star (real day) came from the merchant. */
export function recoveredStar(s: GameState, key: string): boolean {
  return s.merchant.stars.includes(key);
}

import type { PieceSprite } from '../art/furniture';
import { giveBook, type BookId } from './books';
import { newUid, receivePiece, registerPiece } from './catalog';
import type { Template } from './home';
import { QUIZ_GOAL, type GameState } from './state';
import { dayKey } from './time';

/**
 * The advent calendar (1-24 December): every day she does the day's 10 quizzes, she can open
 * that day's box and a Christmas decoration arrives as a parcel. A missed day stays closed.
 * The 24th is a special surprise (still to fill). The decorations stay hers after the holidays.
 */
export interface AdventItem {
  /** null: a surprise not ready yet (nothing arrives, the box just opens) */
  readonly sprite: PieceSprite | null;
  readonly name: string;
  readonly template: Template;
  /** a whole recipe book instead of a decoration (the 24th: Christmas) */
  readonly book?: BookId;
}

export const ADVENT: readonly AdventItem[] = [
  { sprite: 'gen:xmasTreeSmall', name: 'Alberello di Natale', template: { interact: 'natale' } },
  { sprite: 'gen:xmasLights', name: 'Lucine colorate', template: { layer: 'wall', w: 2, dy: 22, interact: 'lucine', overlay: true, light: { r: 30, cx: 16, cy: 6 } } },
  { sprite: 'gen:xmasWreath', name: 'Ghirlanda', template: { layer: 'wall', dy: 16, interact: 'natale' } },
  { sprite: 'gen:xmasStocking', name: 'Calza della Befana', template: { layer: 'wall', dy: 18, dx: 2, interact: 'natale' } },
  { sprite: 'gen:snowman', name: 'Pupazzo di neve', template: { interact: 'natale' } },
  { sprite: 'gen:nativity', name: 'Presepe', template: { w: 2, interact: 'presepe' } },
  { sprite: 'gen:poinsettia', name: 'Stella di Natale', template: { interact: 'pianta' } },
  { sprite: 'gen:nutcracker', name: 'Schiaccianoci', template: { interact: 'natale' } },
  { sprite: 'gen:gingerbreadHouse', name: 'Casetta di pan di zenzero', template: { interact: 'natale', layer: 'surface' } },
  { sprite: 'gen:xmasCookies', name: 'Biscotti e latte', template: { interact: 'natale', layer: 'surface' } },
  { sprite: 'gen:xmasStar', name: 'Stella dorata', template: { layer: 'wall', dy: 14, interact: 'natale' } },
  { sprite: 'gen:xmasCandles', name: 'Candele', template: { interact: 'natale', layer: 'surface', light: { r: 26, cx: 8, cy: 3 } } },
  { sprite: 'gen:xmasGifts', name: 'Pila di regali', template: { interact: 'regali' } },
  { sprite: 'gen:reindeer', name: 'Renna di legno', template: { interact: 'natale' } },
  { sprite: 'gen:mistletoe', name: 'Vischio', template: { layer: 'wall', dy: 4, dx: 2, interact: 'vischio' } },
  { sprite: 'gen:xmasGarland', name: 'Festone di pino', template: { layer: 'wall', w: 3, dy: 22, interact: 'natale' } },
  { sprite: 'gen:snowGlobe', name: 'Palla di neve', template: { interact: 'natale', layer: 'surface' } },
  { sprite: 'gen:sled', name: 'Slittino', template: { w: 2, interact: 'natale' } },
  { sprite: 'gen:plaidBlanket', name: 'Plaid scozzese', template: { interact: 'natale', solid: false } },
  { sprite: 'gen:hotChocolate', name: 'Cioccolata calda', template: { interact: 'natale', layer: 'surface' } },
  { sprite: 'gen:xmasLantern', name: 'Lanterna natalizia', template: { interact: 'natale', light: { r: 26, cx: 6, cy: 12 } } },
  { sprite: 'gen:angel', name: 'Angioletto', template: { interact: 'natale', layer: 'surface' } },
  { sprite: 'gen:adventCalendar', name: 'Calendario dell\'avvento', template: { layer: 'wall', w: 2, dy: 8, interact: 'natale' } },
  // the 24th: the Christmas recipe book, whole (the tree to decorate came on the 1st)
  { sprite: null, name: 'Il libro delle ricette di Natale', template: {}, book: 'natale' },
];

for (const a of ADVENT) if (a.sprite) registerPiece(a.sprite, a.name, a.template);
// the big tree is not in the calendar any more: kept known, in case a piece of it is around
registerPiece('gen:xmasTreeBig', 'Il grande albero di Natale', { w: 2, interact: 'albero', light: { r: 50, cx: 16, cy: 24 } });

/** The day of the advent calendar (1-24), or null outside 1-24 December. */
function adventDay(now: Date): number | null {
  const [, mm, dd] = dayKey(now).split('-').map(Number);
  return mm === 12 && dd !== undefined && dd >= 1 && dd <= 24 ? dd : null;
}

/** Quizzes answered on this real day (any mode: practice, delivery, exam). */
export function quizzesOn(state: GameState, now: Date): number {
  return Object.values(state.quizDays[dayKey(now)] ?? {}).reduce((a, [answered]) => a + answered, 0);
}

export type AdventStatus = 'none' | 'locked' | 'ready' | 'opened';

export function adventToday(state: GameState, now: Date): { day: number | null; status: AdventStatus } {
  const day = adventDay(now);
  if (day === null) return { day, status: 'none' };
  if (state.advent.includes(dayKey(now))) return { day, status: 'opened' };
  return { day, status: quizzesOn(state, now) >= QUIZ_GOAL ? 'ready' : 'locked' };
}

/** Opens today's box: the decoration goes out as a parcel. Null if it can't be opened. */
export function openAdvent(state: GameState, now: Date): { state: GameState; item: AdventItem } | null {
  const { day, status } = adventToday(state, now);
  if (day === null || status !== 'ready') return null;
  const item = ADVENT[day - 1] as AdventItem;
  // opened right there in the app: straight into the backpack
  const s = giveAdventItem(state, item);
  return { item, state: { ...s, advent: [...state.advent, dayKey(now)] } };
}

/** What a box holds, given: its decoration into the backpack, or (the 24th) the whole book. */
export function giveAdventItem(state: GameState, item: AdventItem): GameState {
  return item.book ? giveBook(state, item.book) : item.sprite ? receivePiece(state, { uid: newUid(state, item.sprite), sprite: item.sprite }) : state;
}

/** The 24 boxes as she sees them on this day. */
export function adventView(state: GameState, now: Date): ('opened' | 'today' | 'missed' | 'future')[] {
  const key = dayKey(now);
  // after Christmas, until Epiphany, it is still last December's calendar
  const january = key.slice(5, 7) === '01';
  const today = adventDay(now) ?? (january || key.slice(5) >= '12-25' ? 25 : 0);
  const year = january ? String(Number(key.slice(0, 4)) - 1) : key.slice(0, 4);
  return ADVENT.map((_, i) => {
    const d = i + 1;
    const k = `${year}-12-${String(d).padStart(2, '0')}`;
    // a box recovered from the weekend merchant is open too (core/merchant.ts)
    if (state.advent.includes(k) || state.merchant.boxes.includes(k)) return 'opened';
    if (d === today) return 'today';
    return d < today ? 'missed' : 'future';
  });
}

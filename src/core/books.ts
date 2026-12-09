/**
 * Recipe books: four pages each, one recipe per page, three pieces per page (like a puzzle).
 * A full page opens its recipe; a full book gives a themed piece of furniture. Christmas comes
 * whole from the advent calendar on the 24th; the other books are fished, piece by piece, in the
 * magic lake that opens at cooking level 4 (or once every normal recipe is open). Each fish is paid with quiz answers:
 * the rarer the fish, the more answers; each one brings a single piece in its mouth (the rarity is for
 * the Bestiario, core/bestiary.ts).
 */
import type { PieceSprite } from '../art/furniture';
import { ROOMS } from '../world/rooms';
import { markNew, newUid, placeNear, receivePiece, registerPiece } from './catalog';
import { homeOf } from './home';
import type { GameState } from './state';
import { dayKey } from './time';

export type BookId = 'natale' | 'india' | 'messico' | 'giappone' | 'praga';

export interface BookDef {
  readonly id: BookId;
  readonly title: string;
  /** one per page, in page order */
  readonly recipes: readonly [string, string, string, string];
  /** the furniture a full book gives */
  readonly prize: PieceSprite;
  /** fished in the lake (Christmas is a gift) */
  readonly lake: boolean;
}

export const BOOKS: readonly BookDef[] = [
  { id: 'natale', title: 'Ricette di Natale', recipes: ['tacchino', 'lasagne', 'struffoli', 'cotechino'], prize: 'gen:gingerHouse', lake: false },
  { id: 'india', title: 'Cucina indiana', recipes: ['curry-ceci', 'dal', 'riso-basmati', 'naan'], prize: 'gen:indianLantern', lake: true },
  { id: 'messico', title: 'Cucina messicana', recipes: ['tacos', 'guacamole', 'burrito', 'quesadilla'], prize: 'gen:pinata', lake: true },
  { id: 'giappone', title: 'Cucina giapponese', recipes: ['onigiri', 'gyoza', 'katsu-curry', 'mochi'], prize: 'gen:luckyCat', lake: true },
  { id: 'praga', title: 'Cucina di Praga', recipes: ['pastrami', 'gulasch', 'anatra', 'kulajda'], prize: 'gen:beerMug', lake: true },
];

// the prizes of the full books: furniture like any other, placed from Arreda
registerPiece('gen:gingerHouse', 'Casetta di pan di zenzero', { layer: 'surface', interact: 'natale' });
registerPiece('gen:indianLantern', 'Lanterna indiana', { light: { r: 26, cx: 8, cy: 12 } });
registerPiece('gen:pinata', 'Piñata', {});
registerPiece('gen:luckyCat', 'Gatto portafortuna', { layer: 'surface' });
registerPiece('gen:beerMug', 'Boccale di birra', { layer: 'surface' });

/** The portal to the lake: it appears in the garden once every normal recipe is open. */
export const LAKE_PORTAL: PieceSprite = 'gen:portalLake';
registerPiece(LAKE_PORTAL, 'Portale del lago', { w: 2, interact: 'portaleLago', light: { r: 30, cx: 16, cy: 20 } });
export const LAKE_PORTAL_SPOT = { room: 'cortile', x: 7, y: 3 } as const;

export const PIECES_PER_PAGE = 3;
export const CASTS_PER_DAY = 20;
/** a piece she does not have yet comes this often; otherwise a duplicate (was 1/5 until 9/12:
 * she fished a lot and found almost nothing new) */
export const NEW_PIECE_CHANCE = 2 / 5;
/** after this many duplicates in a row the next fish brings a new piece */
export const MAX_DUPLICATES = 3;
export const DUPLICATE_COINS = 3;

export type FishKind = 'comune' | 'noncomune' | 'raro' | 'leggendario';
/** The rarity is for the collection (the Bestiario): it costs answers, every fish brings one piece. */
export const FISH: Readonly<Record<FishKind, { readonly quizzes: number; readonly weight: number; readonly mistakes: number }>> = {
  comune: { quizzes: 2, weight: 60, mistakes: 0 },
  noncomune: { quizzes: 3, weight: 25, mistakes: 0 },
  raro: { quizzes: 5, weight: 12, mistakes: 0 },
  leggendario: { quizzes: 10, weight: 3, mistakes: 1 },
};
const KINDS = Object.keys(FISH) as FishKind[];

export interface BooksState {
  /** pieces found: "<book>:<page>:<piece>" */
  readonly pieces: readonly string[];
  /** casts of the day */
  readonly casts: { readonly day: string; readonly count: number } | null;
  /** pieces she already saw fill in their book (the new ones fill with a little animation, once) */
  readonly seen: readonly string[];
  /** duplicates in a row since the last new piece (MAX_DUPLICATES caps it) */
  readonly dupes: number;
}

const bookOf = (id: BookId): BookDef => BOOKS.find((b) => b.id === id) as BookDef;

export function pieceIds(id: BookId): string[] {
  const out: string[] = [];
  for (let page = 0; page < 4; page++) for (let n = 0; n < PIECES_PER_PAGE; n++) out.push(`${id}:${page}:${n}`);
  return out;
}

/** Every recipe that lives in a book (kept out of the cooking-level unlocks). */
export function bookRecipeIds(): string[] {
  return BOOKS.flatMap((b) => [...b.recipes]);
}

/** The lake opens once every normal recipe is open (by level or early). */
/** The cooking level that opens the lake (every normal recipe open opens it too, earlier). */
export const LAKE_LEVEL = 4;

export function lakeOpen(state: GameState, normal: readonly { readonly id: string; readonly unlock: number }[], level: number): boolean {
  return level >= LAKE_LEVEL || normal.every((r) => r.unlock <= level || state.bonusRecipes.includes(r.id));
}

export function castsLeft(state: GameState, now: Date): number {
  const c = state.books.casts;
  return CASTS_PER_DAY - (c?.day === dayKey(now) ? c.count : 0);
}

/** The casts a fishing ticket adds to the day it is used (a streak prize). */
export const TICKET_CASTS = 20;

/**
 * A fishing ticket used: 20 more casts today, whenever she likes (they add up: none wasted).
 * Null without a ticket.
 */
export function useFishTicket(state: GameState, now: Date): GameState | null {
  if (state.fishTickets <= 0) return null;
  const day = dayKey(now);
  const count = (state.books.casts?.day === day ? state.books.casts.count : 0) - TICKET_CASTS;
  return { ...state, fishTickets: state.fishTickets - 1, books: { ...state.books, casts: { day, count } } };
}

/** One cast of the line, or null when the day's casts are over. */
export function cast(state: GameState, now: Date): GameState | null {
  if (castsLeft(state, now) <= 0) return null;
  const day = dayKey(now);
  const count = (state.books.casts?.day === day ? state.books.casts.count : 0) + 1;
  return { ...state, books: { ...state.books, casts: { day, count } } };
}

export function drawFish(rng: () => number): FishKind {
  const total = KINDS.reduce((t, k) => t + FISH[k].weight, 0);
  let roll = rng() * total;
  for (const k of KINDS) {
    roll -= FISH[k].weight;
    if (roll < 0) return k;
  }
  return 'comune';
}

/** Pulled up: all the fish's quizzes answered, with no more mistakes than it allows. */
export function landed(kind: FishKind, answers: readonly boolean[]): boolean {
  return answers.length >= FISH[kind].quizzes && answers.filter((a) => !a).length <= FISH[kind].mistakes;
}

export interface Catch {
  readonly state: GameState;
  readonly got: readonly { readonly piece: string; readonly duplicate: boolean }[];
  readonly coins: number;
  /** recipes opened by a full page */
  readonly pages: readonly string[];
  /** books completed */
  readonly books: readonly BookId[];
}

const pick = <T>(list: readonly T[], rng: () => number): T => list[Math.min(list.length - 1, Math.floor(rng() * list.length))] as T;
const pageKey = (piece: string) => piece.split(':').slice(0, 2).join(':');

/** The pieces a landed fish brings, applied: new ones kept, duplicates paid in coins. */
export function catchFish(state: GameState, rng: () => number): Catch {
  // first the book, all the lake's alike (duplicates drawn from her pieces only kept showing the
  // one book she had started); then new or duplicate; a new piece goes to the page closest to
  // done (picked at random they scattered: on 9/12 she had 13 pieces and no recipe)
  const lake = BOOKS.filter((b) => b.lake);
  const has = (p: string) => state.books.pieces.includes(p);
  const missingOf = (b: BookDef) => pieceIds(b.id).filter((p) => !has(p));
  const forced = state.books.dupes >= MAX_DUPLICATES;
  let book = pick(lake, rng);
  const roll = rng();
  if (forced && !missingOf(book).length) book = lake.find((b) => missingOf(b).length) ?? book;
  const missing = missingOf(book);
  const owned = pieceIds(book.id).filter(has);
  const fresh = missing.length > 0 && (owned.length === 0 || forced || roll < NEW_PIECE_CHANCE);
  const got = [{ piece: fresh ? nextPiece(missing, owned) : pick(owned, rng), duplicate: !fresh }];
  const coins = got.filter((g) => g.duplicate).length * DUPLICATE_COINS;
  const counted: GameState = { ...state, coins: state.coins + coins, books: { ...state.books, dupes: fresh ? 0 : state.books.dupes + 1 } };
  const r = addPieces(counted, got.filter((g) => !g.duplicate).map((g) => g.piece));
  return { ...r, got, coins };
}

/** The missing piece of the page with the most pieces found (ties: the first page). */
function nextPiece(missing: readonly string[], owned: readonly string[]): string {
  const page = (p: string) => p.split(':')[1];
  const found = (p: string) => owned.filter((o) => page(o) === page(p)).length;
  return missing.reduce((best, p) => (found(p) > found(best) ? p : best));
}

/** New pieces in: pages that fill open their recipe, books that fill give their prize. */
function addPieces(state: GameState, pieces: readonly string[]): { state: GameState; pages: string[]; books: BookId[] } {
  const before = new Set(state.books.pieces);
  const after = new Set([...before, ...pieces]);
  let s: GameState = { ...state, books: { ...state.books, pieces: [...after] } };
  const pages: string[] = [];
  const books: BookId[] = [];
  for (const b of BOOKS) {
    const all = pieceIds(b.id);
    b.recipes.forEach((recipe, page) => {
      const mine = all.filter((p) => pageKey(p) === `${b.id}:${page}`);
      if (mine.every((p) => after.has(p)) && !mine.every((p) => before.has(p))) {
        pages.push(recipe);
        if (!s.bonusRecipes.includes(recipe)) s = { ...s, bonusRecipes: [...s.bonusRecipes, recipe] };
      }
    });
    if (all.every((p) => after.has(p)) && !all.every((p) => before.has(p))) {
      books.push(b.id);
      const uid = newUid(s, b.prize);
      s = markNew(receivePiece(s, { uid, sprite: b.prize }), uid);
    }
  }
  return { state: s, pages, books };
}

/** Some pieces in, as if found (dev: ?quasi). */
export function givePieces(state: GameState, pieces: readonly string[]): GameState {
  return addPieces(state, pieces).state;
}

/** A whole book as a gift (Christmas, on the 24th). Already hers: the same state. */
export function giveBook(state: GameState, id: BookId): GameState {
  const all = pieceIds(id);
  if (all.every((p) => state.books.pieces.includes(p))) return state;
  return addPieces(state, all).state;
}

export interface BookView {
  readonly id: BookId;
  readonly title: string;
  readonly lake: boolean;
  readonly complete: boolean;
  readonly pages: readonly { readonly recipe: string; readonly have: number; readonly open: boolean }[];
}

/** The shelf of the Ricettario. */
export function booksView(state: GameState): BookView[] {
  const have = new Set(state.books.pieces);
  return BOOKS.map((b) => {
    const pages = b.recipes.map((recipe, page) => {
      const n = pieceIds(b.id).filter((p) => pageKey(p) === `${b.id}:${page}` && have.has(p)).length;
      return { recipe, have: n, open: n === PIECES_PER_PAGE };
    });
    return { id: b.id, title: b.title, lake: b.lake, complete: pages.every((p) => p.open), pages };
  });
}

export const bookById = bookOf;

/** The lake just opened: its portal in the garden (once; wherever she moves it later, it stays). */
export function withLakePortal(state: GameState, normal: readonly { readonly id: string; readonly unlock: number }[], level: number): GameState {
  if (!lakeOpen(state, normal, level)) return state;
  const home = homeOf(state.home, ROOMS);
  if ([...home.placed, ...home.backpack, ...state.parcels].some((p) => p.sprite === LAKE_PORTAL)) return state;
  return placeNear(state, { uid: `${LAKE_PORTAL}#1`, sprite: LAKE_PORTAL }, LAKE_PORTAL_SPOT);
}

/** Pieces of a book she found but has not seen fill yet. */
export function freshPieces(state: GameState, id: BookId): string[] {
  const seen = new Set(state.books.seen ?? []);
  return state.books.pieces.filter((p) => p.startsWith(`${id}:`) && !seen.has(p));
}

/** She opened the book: its pieces are seen. */
export function markSeen(state: GameState, id: BookId): GameState {
  const fresh = freshPieces(state, id);
  if (!fresh.length) return state;
  return { ...state, books: { ...state.books, seen: [...(state.books.seen ?? []), ...fresh] } };
}

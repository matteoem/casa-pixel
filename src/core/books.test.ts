import { describe, expect, it } from 'vitest';
import { newState, type GameState } from './state';
import {
  BOOKS,
  CASTS_PER_DAY,
  DUPLICATE_COINS,
  FISH,
  bookRecipeIds,
  booksView,
  cast,
  castsLeft,
  catchFish,
  NEW_PIECE_CHANCE,
  LAKE_LEVEL,
  drawFish,
  giveBook,
  lakeOpen,
  landed,
  pieceIds,
  useFishTicket,
} from './books';

const day = (d: number, h = 16) => new Date(2027, 0, d, h);
/** a fixed sequence of "random" numbers, then repeats the last */
const seq = (...xs: number[]) => {
  let i = 0;
  return () => xs[Math.min(i++, xs.length - 1)] as number;
};
const lakeBooks = BOOKS.filter((b) => b.lake);
const allLakePieces = lakeBooks.flatMap((b) => pieceIds(b.id));
const withPieces = (pieces: string[], s: GameState = newState()): GameState => ({ ...s, books: { ...s.books, pieces } });

describe('the books', () => {
  it('five books of four recipes; Christmas is not fished', () => {
    expect(BOOKS.map((b) => b.id)).toEqual(['natale', 'india', 'messico', 'giappone', 'praga']);
    for (const b of BOOKS) expect(b.recipes).toHaveLength(4);
    expect(BOOKS.find((b) => b.id === 'natale')?.lake).toBe(false);
    expect(lakeBooks).toHaveLength(4);
  });

  it('every page has three pieces', () => {
    expect(pieceIds('india')).toHaveLength(12);
    expect(pieceIds('india')[0]).toBe('india:0:0');
    expect(allLakePieces).toHaveLength(48);
  });

  it('the book recipes are known to the book (to keep them out of the level unlocks)', () => {
    expect(bookRecipeIds()).toContain('pastrami');
    expect(bookRecipeIds()).toContain('tacchino');
    expect(bookRecipeIds()).toHaveLength(20);
  });
});

describe('the lake', () => {
  it(`opens at cooking level ${LAKE_LEVEL}, or earlier when every normal recipe is open`, () => {
    expect(LAKE_LEVEL).toBe(4);
    const normal = [{ id: 'a', unlock: 1 }, { id: 'b', unlock: 6 }];
    expect(lakeOpen(newState(), normal, 3)).toBe(false);
    expect(lakeOpen(newState(), normal, 4)).toBe(true);
    expect(lakeOpen({ ...newState(), bonusRecipes: ['b'] }, normal, 1)).toBe(true);
    expect(lakeOpen(newState(), normal, 6)).toBe(true);
  });

  it(`${CASTS_PER_DAY} casts a day, counted on the cast (an escaped fish counts too)`, () => {
    let s = newState();
    expect(castsLeft(s, day(3))).toBe(CASTS_PER_DAY);
    for (let i = 0; i < CASTS_PER_DAY; i++) s = cast(s, day(3)) as GameState;
    expect(castsLeft(s, day(3))).toBe(0);
    expect(cast(s, day(3))).toBeNull();
    // a new day, new casts
    expect(castsLeft(s, day(4))).toBe(CASTS_PER_DAY);
    expect(cast(s, day(4))).not.toBeNull();
  });
});

describe('the fish', () => {
  it('rarer fish want more quizzes (the rarity is for the collection: every fish brings one piece)', () => {
    expect([FISH.comune.quizzes, FISH.noncomune.quizzes, FISH.raro.quizzes, FISH.leggendario.quizzes]).toEqual([2, 3, 5, 10]);
  });

  it('drawn by weight: mostly common, legendary rare', () => {
    expect(drawFish(() => 0)).toBe('comune');
    expect(drawFish(() => 0.7)).toBe('noncomune');
    expect(drawFish(() => 0.9)).toBe('raro');
    expect(drawFish(() => 0.99)).toBe('leggendario');
  });

  it('landed only with the right answers: one mistake allowed for the legendary only', () => {
    expect(landed('comune', [true, true])).toBe(true);
    expect(landed('comune', [true, false])).toBe(false);
    expect(landed('raro', [true, true, true, true])).toBe(false); // not finished
    const ten = Array(10).fill(true);
    expect(landed('leggendario', ten)).toBe(true);
    expect(landed('leggendario', [false, ...ten.slice(1)])).toBe(true);
    expect(landed('leggendario', [false, false, ...ten.slice(2)])).toBe(false);
  });
});

describe('a catch', () => {
  it('a common fish: one new piece when the dice say new', () => {
    const r = catchFish(newState(), seq(0, 0));
    expect(r.got).toEqual([{ piece: allLakePieces[0], duplicate: false }]);
    expect(r.state.books.pieces).toEqual([allLakePieces[0]]);
    expect(r.coins).toBe(0);
  });

  it('the piece is new 2 times out of 5: otherwise a duplicate, that becomes coins', () => {
    expect(NEW_PIECE_CHANCE).toBe(2 / 5);
    const s = withPieces([allLakePieces[5] as string]);
    // first the book (0: the Indian one, where the piece is), then new or duplicate
    expect(catchFish(s, seq(0, 0.39, 0)).got[0]?.duplicate).toBe(false);
    const r = catchFish(s, seq(0, 0.4, 0));
    expect(r.got).toEqual([{ piece: allLakePieces[5], duplicate: true }]);
    expect(r.coins).toBe(DUPLICATE_COINS);
    expect(r.state.coins).toBe(s.coins + DUPLICATE_COINS);
    expect(r.state.books.pieces).toEqual(s.books.pieces);
  });

  it('nothing owned yet: never a duplicate', () => {
    const r = catchFish(newState(), seq(0.9, 0));
    expect(r.got[0]?.duplicate).toBe(false);
  });

  it('a full page opens its recipe; the full book gives its prize to the backpack, marked new', () => {
    const india = pieceIds('india');
    let s = withPieces(india.slice(0, 2));
    let r = catchFish(s, seq(0, 0)); // a new piece, the first one missing: india:0:2
    expect(r.state.books.pieces).toContain('india:0:2');
    expect(r.pages).toEqual(['curry-ceci']);
    expect(r.state.bonusRecipes).toContain('curry-ceci');
    // the whole book but one piece
    s = withPieces(india.slice(0, 11));
    r = catchFish(s, seq(0, 0));
    expect(r.books).toEqual(['india']);
    expect(r.state.home?.backpack.some((b) => b.sprite === 'gen:indianLantern')).toBe(true);
    expect(r.state.newPieces.length).toBe(s.newPieces.length + 1);
  });

  it('one piece per fish, whatever its rarity', () => {
    const r = catchFish(newState(), seq(0, 0));
    expect(r.got).toHaveLength(1);
  });

  it('every lake book comes up alike, even with the pieces of one book only (bug: always the same book)', () => {
    // her save on 3 Dec 2026: one piece, of the Indian book; fish after fish showed the same book
    const s = withPieces(['india:1:1']);
    let seed = 7;
    const rng = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const n: Record<string, number> = {};
    for (let i = 0; i < 400; i++) {
      const book = catchFish(s, rng).got[0]!.piece.split(':')[0]!;
      n[book] = (n[book] ?? 0) + 1;
    }
    for (const b of lakeBooks) expect(n[b.id] ?? 0, `${b.id}: ${JSON.stringify(n)}`).toBeGreaterThan(400 * 0.15);
  });

  it('the first piece of a book is always new; then new 2 times out of 5', () => {
    const s = withPieces(['india:1:1']);
    // the dice pick the Mexican book (the 2nd of 4): she has none of it, so new (no dice for new or duplicate)
    expect(catchFish(s, seq(0.3, 0)).got[0]).toEqual({ piece: 'messico:0:0', duplicate: false });
  });

  it('a new piece goes to the page closest to done (her save on 9 Dec: 13 pieces scattered, no recipe)', () => {
    const s = withPieces(['india:0:1', 'india:1:1', 'india:3:2', 'india:3:0']);
    expect(catchFish(s, seq(0, 0, 0)).got[0]).toEqual({ piece: 'india:3:1', duplicate: false });
    // a tie: the first page
    expect(catchFish(withPieces(['india:2:0', 'india:1:2']), seq(0, 0, 0)).got[0]?.piece).toBe('india:1:0');
  });

  it('never more than 3 duplicates in a row: the 4th fish brings a new piece', () => {
    let s = withPieces(['praga:0:0']);
    const rng = () => 0.99; // always the last book (Prague), always "duplicate"
    const got: boolean[] = [];
    for (let i = 0; i < 8; i++) {
      const r = catchFish(s, rng);
      got.push(r.got[0]!.duplicate);
      s = r.state;
    }
    expect(got).toEqual([true, true, true, false, true, true, true, false]);
  });

  it('a forced new piece from a finished book goes to a book with pieces missing', () => {
    const s = withPieces(pieceIds('india'));
    const forced = { ...s, books: { ...s.books, dupes: 3 } };
    const r = catchFish(forced, seq(0, 0.99, 0));
    expect(r.got[0]?.duplicate).toBe(false);
    expect(r.got[0]?.piece.startsWith('india')).toBe(false);
    expect(r.state.books.dupes).toBe(0);
  });

  it('everything found: all duplicates, all coins', () => {
    const s = withPieces(allLakePieces);
    const r = catchFish(s, seq(0, 0));
    expect(r.got).toEqual([{ piece: allLakePieces[0], duplicate: true }]);
    expect(r.coins).toBe(DUPLICATE_COINS);
  });
});

describe('Christmas', () => {
  it('the book comes whole: four recipes open, the prize in the backpack', () => {
    const s = giveBook(newState(), 'natale');
    expect(s.books.pieces).toEqual(expect.arrayContaining(pieceIds('natale')));
    expect(s.bonusRecipes).toEqual(expect.arrayContaining(['tacchino', 'lasagne', 'struffoli', 'cotechino']));
    expect(s.home?.backpack.some((b) => b.sprite === 'gen:gingerHouse')).toBe(true);
    // twice: nothing new
    expect(giveBook(s, 'natale')).toBe(s);
  });
});

describe('the shelf', () => {
  it('per book: pieces of each page, the recipes open, complete or not', () => {
    const s = withPieces(['india:0:0', 'india:0:1', 'india:0:2', 'india:1:0']);
    const india = booksView(s).find((b) => b.id === 'india');
    expect(india?.pages.map((p) => p.have)).toEqual([3, 1, 0, 0]);
    expect(india?.pages[0]?.open).toBe(true);
    expect(india?.complete).toBe(false);
    expect(booksView(giveBook(newState(), 'natale')).find((b) => b.id === 'natale')?.complete).toBe(true);
  });
});

describe('the save', () => {
  it('a new game has empty books', () => {
    expect(newState().books).toEqual({ pieces: [], casts: null, seen: [], dupes: 0 });
  });
});

describe('the book recipes', () => {
  it('every page has its recipe, with every sprite drawn', async () => {
    const { BOOK_RECIPES, INGREDIENTS, RECIPE_BOOK } = await import('../content/cookbook');
    const { BASE_INGREDIENTS, nextLockedRecipe } = await import('./pantry');
    const ids = BOOK_RECIPES.map((r) => r.id);
    expect(ids.sort()).toEqual(bookRecipeIds().sort());
    const files = Object.keys(import.meta.glob('../assets/sprites/*/*.png'));
    const art = (group: string, name: string) => files.includes(`../assets/sprites/${group}/${name}.png`);
    for (const r of BOOK_RECIPES) {
      expect(art('dishes', r.id), r.id).toBe(true);
      for (const i of r.ingredients) expect(i in INGREDIENTS || BASE_INGREDIENTS.includes(i), `${r.id}: ${i}`).toBe(true);
      for (const step of r.steps) {
        if (step.stage && step.stage !== 'dish') expect(art('stages', step.stage), `${r.id}: ${step.stage}`).toBe(true);
        if (step.kind === 'garnish') for (const g of step.ingredients) expect(art('pieces', g), `${r.id}: ${g}`).toBe(true);
        if ('ingredient' in step && step.ingredient) expect(art('ingredients', step.ingredient) || BASE_INGREDIENTS.includes(step.ingredient), `${r.id}: ${step.ingredient}`).toBe(true);
      }
      expect(Number.isFinite(r.unlock)).toBe(false);
    }
    for (const i of Object.keys(INGREDIENTS)) expect(art('ingredients', i), i).toBe(true);
    // all normal recipes open: the next one by level is none, never a book recipe
    expect(nextLockedRecipe([...RECIPE_BOOK, ...BOOK_RECIPES], 99)).toBeNull();
  });
});

describe('the lake portal', () => {
  const normal = [{ id: 'a', unlock: 1 }];
  it('appears in the garden once the lake opens, only once', async () => {
    const { LAKE_PORTAL, withLakePortal } = await import('./books');
    expect(withLakePortal(newState(), [{ id: 'a', unlock: 9 }], 1)).toEqual(newState());
    const s = withLakePortal(newState(), normal, 1);
    const placed = s.home?.placed.filter((p) => p.sprite === LAKE_PORTAL) ?? [];
    expect(placed).toHaveLength(1);
    expect(placed[0]?.room).toBe('cortile');
    expect(withLakePortal(s, normal, 1)).toBe(s);
  });
});

describe('pieces seen in the book', () => {
  it('a piece just found fills on screen once: then it is seen', async () => {
    const { freshPieces, markSeen } = await import('./books');
    const s = withPieces(['india:0:0', 'india:1:2', 'messico:0:0']);
    expect(freshPieces(s, 'india')).toEqual(['india:0:0', 'india:1:2']);
    const seen = markSeen(s, 'india');
    expect(freshPieces(seen, 'india')).toEqual([]);
    expect(freshPieces(seen, 'messico')).toEqual(['messico:0:0']);
    expect(markSeen(seen, 'india')).toBe(seen);
  });

  it('an old save without the list: nothing to animate is lost, all its pieces are fresh once', async () => {
    const { freshPieces } = await import('./books');
    const old = { ...newState(), books: { pieces: ['praga:0:0'], casts: null } } as unknown as GameState;
    expect(freshPieces(old, 'praga')).toEqual(['praga:0:0']);
  });
});

describe('a fishing ticket', () => {
  const now = new Date(2026, 11, 5, 18);
  it('gives 20 more casts today, whenever she likes', () => {
    let s: GameState = { ...newState(), fishTickets: 1 };
    for (let i = 0; i < 5; i++) s = cast(s, now)!;
    expect(castsLeft(s, now)).toBe(CASTS_PER_DAY - 5);
    const used = useFishTicket(s, now)!;
    expect(castsLeft(used, now)).toBe(CASTS_PER_DAY - 5 + 20);
    expect(used.fishTickets).toBe(0);
  });
  it('works on a day with no cast yet, and only today', () => {
    const used = useFishTicket({ ...newState(), fishTickets: 2 }, now)!;
    expect(castsLeft(used, now)).toBe(CASTS_PER_DAY + 20);
    expect(castsLeft(used, new Date(2026, 11, 6, 18))).toBe(CASTS_PER_DAY);
    expect(used.fishTickets).toBe(1);
  });
  it('needs a ticket', () => {
    expect(useFishTicket(newState(), now)).toBeNull();
  });
});

import { describe, expect, it } from 'vitest';
import { ROOMS } from '../world/rooms';
import { homeOf } from './home';
import { newState, type GameState } from './state';
import { FISH_SPECIES } from '../content/fish';
import { GOLD_PEDESTALS, HALL_PEDESTALS } from '../world/rooms';
import { BOOKS, pieceIds } from './books';
import { checkTrophies, QUIZ_CHAPTERS, TROPHIES, trophyProgress } from './trophies';

const now = new Date(2026, 11, 3, 18);
const recipes = ['a', 'b'];
const check = (s: GameState) => checkTrophies(s, now, recipes);

describe('trophies', () => {
  it('nothing done, nothing won', () => {
    expect(check(newState()).newly).toEqual([]);
  });
  it('the first scheda, a perfect one, a passed exam', () => {
    const s = { ...newState(), schede: [{ day: '2026-12-03', errors: 0, at: '' }], exams: [{ day: '2026-12-03', errors: 3, at: '' }] };
    expect(check(s).newly).toEqual(['prima-scheda', 'scheda-perfetta', 'esame-superato']);
  });
  it('quizzes: 100 and 500 in total; 7 and 30 days in a row', () => {
    expect(check({ ...newState(), quizTotal: 120 }).newly).toEqual(['cento-quiz']);
    const week = Array.from({ length: 7 }, (_, i) => `2026-11-${String(27 + i).padStart(2, '0')}`).map((d) => d.replace('2026-11-31', '2026-12-01').replace('2026-11-32', '2026-12-02').replace('2026-11-33', '2026-12-03'));
    expect(check({ ...newState(), streakDays: week }).newly).toEqual(['sette-giorni']);
  });
  it('cooking: a dish with 3 stars, 10 dishes, every recipe with 3 stars', () => {
    const s = { ...newState(), cookBook: { a: { best: 3, times: 6 }, b: { best: 3, times: 4 } } };
    expect(check(s).newly).toEqual(['tre-stelle', 'dieci-piatti', 'tutte-ricette']);
  });
  it('a trophy is won once', () => {
    const s = check({ ...newState(), quizTotal: 120 }).state;
    expect(check(s).newly).toEqual([]);
    expect(s.trophies).toEqual(['cento-quiz']);
  });
  it('the first trophy opens the portal in the corridor, against the wall under the painting', () => {
    const s = check({ ...newState(), quizTotal: 120 }).state;
    const portal = homeOf(s.home, ROOMS).placed.filter((p) => p.sprite === 'gen:portal0');
    expect(portal).toHaveLength(1);
    expect(portal[0]).toMatchObject({ room: 'corridoio', x: 7, y: 3 });
    const again = check({ ...s, quizTotal: 600 }).state;
    expect(homeOf(again.home, ROOMS).placed.filter((p) => p.sprite === 'gen:portal0')).toHaveLength(1);
  });
  it('fifteen everyday trophies, each with its own drawing, and twelve hard ones: a pedestal each', () => {
    const easy = TROPHIES.filter((t) => !t.hard);
    expect(easy).toHaveLength(15);
    expect(new Set(easy.map((t) => t.sprite)).size).toBe(15);
    const hard = TROPHIES.filter((t) => t.hard);
    expect(hard).toHaveLength(12);
    expect(new Set(hard.map((t) => t.sprite)).size).toBe(12);
    expect(HALL_PEDESTALS).toHaveLength(easy.length);
    expect(GOLD_PEDESTALS).toHaveLength(hard.length);
  });
  it('the chapters counted by the encyclopedia are the ones of the quiz listing', () => {
    const bank = Object.values(import.meta.glob('../../public/quiz/bank.json', { eager: true, import: 'default' }))[0] as { chapters: unknown[] };
    expect(bank.chapters).toHaveLength(QUIZ_CHAPTERS);
  });
});

describe('the hard trophies (the golden wing)', () => {
  const ex = (errors: number) => ({ day: '2026-12-03', errors, at: '' });
  const only = (s: GameState) => check(s).newly.filter((id) => TROPHIES.find((t) => t.id === id)?.hard);
  it('a thousand quizzes', () => {
    expect(only({ ...newState(), quizTotal: 999 })).toEqual([]);
    expect(only({ ...newState(), quizTotal: 1000 })).toEqual(['mille-quiz']);
  });
  it('a simulated exam with no errors', () => {
    expect(only({ ...newState(), exams: [ex(0)] })).toEqual(['esame-perfetto']);
  });
  it('five simulated exams passed in a row, no failed one in between', () => {
    expect(only({ ...newState(), exams: [ex(1), ex(2), ex(9), ex(1), ex(1)] })).toEqual([]);
    expect(only({ ...newState(), exams: [ex(9), ex(1), ex(2), ex(3), ex(1), ex(2)] })).toEqual(['cinque-di-fila']);
  });
  it('50 right answers in every chapter of the quiz', () => {
    const all = Object.fromEntries(Array.from({ length: QUIZ_CHAPTERS }, (_, i) => [String(i + 1), 50]));
    expect(only({ ...newState(), chapterRight: { ...all, '1': 49 } })).toEqual([]);
    expect(only({ ...newState(), chapterRight: all })).toEqual(['enciclopedia']);
  });
  it('60 days in a row', () => {
    const days = Array.from({ length: 60 }, (_, i) => new Date(Date.UTC(2026, 9, 5 + i)).toISOString().slice(0, 10));
    expect(only({ ...newState(), streakDays: days })).toEqual(['sessanta-giorni']);
  });
  it('50 deliveries', () => {
    expect(only({ ...newState(), deliveriesTotal: 50 })).toEqual(['corriere']);
  });
  it('all 24 advent boxes of one December', () => {
    const dec = (y: number) => Array.from({ length: 24 }, (_, i) => `${y}-12-${String(i + 1).padStart(2, '0')}`);
    expect(only({ ...newState(), advent: [...dec(2026).slice(1), '2027-12-01'] })).toEqual([]);
    expect(only({ ...newState(), advent: dec(2026) })).toEqual(['avvento-completo']);
  });
  it('the vacuum passed on 30 days', () => {
    const chores = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`2026-10-${String(i + 1).padStart(2, '0')}`, ['pulire']]));
    expect(only({ ...newState(), chores: { ...chores, '2026-10-30': ['letto'] } })).toEqual([]);
    expect(only({ ...newState(), chores })).toEqual(['casa-splendente']);
  });
});

describe('the lake trophies', () => {
  const fished = (fish: Record<string, number>, pieces: string[] = []): GameState => ({ ...newState(), bestiary: { fish, records: {}, firstDay: {}, insects: {} }, books: { pieces, casts: null, seen: [], dupes: 0 } });
  const won = (s: GameState) => check(s).newly;
  const ids = (n: number) => FISH_SPECIES.filter((f) => f.kind !== 'leggendario').slice(0, n).map((f) => f.id);
  const lake = BOOKS.filter((b) => b.lake);
  it('the first creature of the lake', () => {
    expect(won(fished({ loafFish: 1 }))).toEqual(['primo-pesce']);
  });
  it('a page completed at the lake (Christmas, given whole, does not count)', () => {
    const india = pieceIds('india');
    expect(won(fished({}, india.slice(0, 2)))).toEqual([]);
    expect(won(fished({}, india.slice(0, 3)))).toEqual(['pagina-lago']);
    expect(won(fished({}, pieceIds('natale')))).toEqual([]);
  });
  it('twenty different creatures; a legendary one', () => {
    expect(won(fished(Object.fromEntries(ids(19).map((i) => [i, 1]))))).toEqual(['primo-pesce']);
    expect(won(fished(Object.fromEntries(ids(20).map((i) => [i, 1]))))).toEqual(['primo-pesce', 'mezzo-bestiario']);
    expect(won(fished({ grandChef: 1 }))).toEqual(['primo-pesce', 'leggendario']);
  });
  it('hard: the whole Bestiario, every lake book, 200 catches in all', () => {
    const all = Object.fromEntries(FISH_SPECIES.map((f) => [f.id, 1]));
    expect(won(fished(all))).toContain('bestiario-completo');
    expect(won(fished({ loafFish: 199 }))).not.toContain('pescatrice');
    expect(won(fished({ loafFish: 150, sushiKoi: 50 }))).toContain('pescatrice');
    const books = lake.flatMap((b) => pieceIds(b.id));
    expect(won(fished({}, books.slice(1)))).not.toContain('biblioteca-lago');
    expect(won(fished({}, books))).toContain('biblioteca-lago');
  });
});

describe('how far she is from a trophy', () => {
  const today = '2026-12-03';
  const prog = (s: GameState, id: string) => trophyProgress(s, id, today, recipes);
  it('the counted ones say how many out of how many', () => {
    expect(prog({ ...newState(), quizTotal: 312 }, 'cinquecento-quiz')).toEqual({ have: 312, need: 500, unit: 'quiz' });
    expect(prog({ ...newState(), cookBook: { a: { best: 3, times: 4 } } }, 'dieci-piatti')).toEqual({ have: 4, need: 10, unit: 'piatti' });
    expect(prog({ ...newState(), cookBook: { a: { best: 3, times: 1 } } }, 'tutte-ricette')).toEqual({ have: 1, need: 2, unit: 'ricette' });
    expect(prog({ ...newState(), deliveriesTotal: 7 }, 'corriere')).toEqual({ have: 7, need: 50, unit: 'ordini' });
  });
  it('never past the goal', () => {
    expect(prog({ ...newState(), quizTotal: 2000 }, 'cento-quiz')).toEqual({ have: 100, need: 100, unit: 'quiz' });
  });
  it('the one-off ones have no count', () => {
    for (const id of ['prima-scheda', 'scheda-perfetta', 'esame-superato', 'tre-stelle', 'primo-pesce', 'pagina-lago', 'leggendario', 'esame-perfetto']) expect(prog(newState(), id), id).toBeNull();
    expect(prog(newState(), 'nonEsiste')).toBeNull();
  });
  it('a count that reaches its goal is the same as winning the trophy', () => {
    // states where each counted trophy is just reached, and just missed
    const states: GameState[] = [
      newState(),
      { ...newState(), quizTotal: 99 },
      { ...newState(), quizTotal: 100 },
      { ...newState(), quizTotal: 1000 },
      { ...newState(), cookBook: { a: { best: 3, times: 9 } } },
      { ...newState(), cookBook: { a: { best: 3, times: 5 }, b: { best: 3, times: 5 } } },
      { ...newState(), deliveriesTotal: 50 },
      { ...newState(), bestiary: { fish: Object.fromEntries(FISH_SPECIES.map((f) => [f.id, 5])), records: {}, firstDay: {}, insects: {} } },
      { ...newState(), chores: Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`2026-11-${String(i + 1).padStart(2, '0')}`, ['pulire']])) },
      { ...newState(), exams: Array.from({ length: 5 }, () => ({ day: today, errors: 1, at: '' })) },
    ];
    for (const s of states)
      for (const t of TROPHIES) {
        const p = prog(s, t.id);
        if (p) expect(p.have >= p.need, `${t.id} ${p.have}/${p.need}`).toBe(t.when(s, today, recipes));
      }
  });
});

describe('the ants (10/12)', () => {
  const colony = (c: Partial<GameState['colony']>): GameState => ({ ...newState(), colony: { ...newState().colony, ...c } });
  const won = (s: GameState) => checkTrophies(s, new Date(2026, 11, 20, 12), []).newly;
  it('"La storia delle formiche" when the Drop is on its altar', () => {
    expect(won(colony({ stage: 5, drop: 'portata' }))).not.toContain('storia-formiche');
    expect(won(colony({ stage: 5, drop: 'altare' }))).toContain('storia-formiche');
  });
  it('"Degna di una regina" (golden) at the top tier of the queen\'s contest', () => {
    expect(won(colony({ stage: 5, tier: 3 }))).not.toContain('degna-regina');
    expect(won(colony({ stage: 5, tier: 4 }))).toContain('degna-regina');
    expect(TROPHIES.find((t) => t.id === 'degna-regina')!.hard).toBe(true);
  });
});

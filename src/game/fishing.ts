import { spriteUrl } from '../art/sprites';
import type { GameState } from '../core/state';
import { sfx } from '../audio/sfx';
import { content, line } from '../content/bundle';
import { ALL_RECIPES, RECIPE_BOOK } from '../content/cookbook';
import { ALL_FISH, FISH_SPECIES } from '../content/fish';
import { drawCatch, drawSize, drawSpecies, recordCatch } from '../core/bestiary';
import { BOOKS, DUPLICATE_COINS, FISH, PIECES_PER_PAGE, TICKET_CASTS, cast, castsLeft, catchFish, landed, useFishTicket, withLakePortal, type FishKind } from '../core/books';
import { addQuizAnswers } from '../core/calendar';
import { cookLevelFor } from '../core/cooking';
import { buildMixed } from '../core/exam';
import { recordAnswers, statsView } from '../core/stats';
import { loadBank } from '../quiz/bank';
import { services } from '../services';
import { choose, think } from '../ui/overlays';
import { runQuiz } from '../ui/quizRunner';
import { unbox } from '../ui/unbox';
import { castLine, fishingStage } from './fishingCast';
import { recordCatchForQuests } from '../core/quests';
import { logEvent } from './log';
import { gameNow, now, store } from './store';
import { dayKey } from '../core/time';
import { castsLine } from '../core/deep';
import { DEV_TOOLS } from '../devTools';

const FISH_NAME: Record<FishKind, string> = { comune: 'Un pesce comune', noncomune: 'Un pesce non comune', raro: 'Un pesce raro ✦', leggendario: 'Un pesce leggendario ✦✦✦' };
const AURA: Record<FishKind, string | undefined> = { comune: undefined, noncomune: 'rara', raro: 'epica', leggendario: 'leggendaria' };
const portrait = () => content().portraits?.['lui-normale'];

/** The first time at the lake: he explains it (his lines are sealed; these are the neutral drafts). */
export async function lakeWelcomeIfDue(): Promise<void> {
  const s = store.state;
  if (s.tipsSeen.includes('lago')) return;
  store.set({ ...s, tipsSeen: [...s.tipsSeen, 'lago'] });
  const { hud, modals } = services();
  await think(
    hud,
    modals,
    line('lago.benvenuto', [
      'Wow, incredibile! Guarda: hai scoperto un altro mondo!',
      'Ho dato un’occhiata in giro: in questo lago nuotano creature di tutti i tipi. Pesci, granchi, polpi… e qualcuna è rarissima!',
      'E guarda bene: ognuna ha in bocca un pezzo di pagina di un ricettario.',
      'Mettiti sulla riva o sul molo, guarda l’acqua e premi A per lanciare la lenza.',
      'Quando compare il "!", premi A: ha abboccato! Per tirarla su servono delle risposte giuste ai quiz. Più è rara, più quiz servono.',
      'Tre pezzi fanno una pagina, cioè una ricetta nuova. Quattro pagine, un libro intero: li trovi nel Ricettario, sullo scaffale dei libri.',
      'E ogni creatura che peschi finisce nel Bestiario, una nuova app sul telefono. Riuscirai a pescarle tutte?',
      'Proviamo a pescare?',
    ]),
    portrait(),
  );
}

/**
 * The lake just opened: the portal in the garden at once, and his line about it once she is free
 * (not walking, nothing open: the phone, the kitchen, a dialog), so it never lands on top of a
 * screen that is taking the keys.
 */
export function watchLake(): void {
  let pending = false;
  const check = () => {
    const s = store.state;
    const next = withLakePortal(s, RECIPE_BOOK, cookLevelFor(s.cookXp));
    if (next === s) return;
    store.set(next);
    logEvent('lake', 'portal');
    pending = true;
  };
  const speak = () => {
    if (!pending || !isFree()) return;
    pending = false;
    const { hud, modals } = services();
    void think(
      hud,
      modals,
      line('lago.portale', [
        'Wow, la tua passione per i quiz e per la cucina è così forte che ha materializzato un altro portale magico!',
        'È in giardino. Vai a vedere che cos’è!',
      ]),
      portrait(),
    );
  };
  // only once the house is up (not over the title screen): armLake() at the end of its start
  store.subscribe(() => {
    if (armed) queueMicrotask(check);
  });
  arm = () => {
    armed = true;
    check();
    window.setInterval(speak, 500);
  };
}
let armed = false;
let arm = () => {};
let isFree = () => false;
/** The house is ready (after the greetings of the start): the lake check may speak when `free`. */
export function armLake(free: () => boolean): void {
  isFree = free;
  arm();
}

/** A at the water: one cast, maybe a fish, paid with quiz answers. */
export async function goFishing(): Promise<void> {
  const { hud, modals } = services();
  if (castsLeft(store.state, now()) <= 0) {
    // out of casts: a fishing ticket (a streak prize), if she has one, brings 20 more
    if (store.state.fishTickets > 0) {
      const pick = await choose(hud, modals, `Hai un biglietto di pesca: lo usi? Ti dà ${TICKET_CASTS} lanci.`, ['Sì, lo uso', 'No, torno domani']);
      const next = pick === 0 ? useFishTicket(store.state, now()) : null;
      if (!next) return;
      store.set(next);
      logEvent('fish', 'ticket');
      sfx.purchase();
    } else {
      await think(hud, modals, ['Per oggi i pesci sono stanchi.', 'Torna domani: ci sono 20 lanci al giorno.']);
      return;
    }
  }
  // the fish is chosen before the cast: its shadow in the water is as big as it is rare
  // dev: ?pesce=<rarità> the fish that bites, ?preso it is always caught, ?specie=<id> that species
  const dev = DEV_TOOLS ? new URLSearchParams(window.location.search) : null;
  const forced = dev?.get('pesce') as FishKind | null | undefined;
  const species0 = FISH_SPECIES.find((x) => x.id === dev?.get('specie'));
  // the rules of 4/12 (core/draws.ts): never-caught species preferred, a missing legendary after
  // a long run without one; the count of casts since the last legendary is saved with the cast
  const drawn = drawCatch(store.state, Math.random);
  const kind = species0?.kind ?? (forced && forced in FISH ? forced : drawn.kind);
  const species = species0?.id ?? (kind === drawn.kind ? drawn.species : drawSpecies(kind, Math.random));
  const stage = fishingStage();
  try {
    await fishFor(kind, species, dev, drawn.state.pity);
  } finally {
    stage?.reset();
  }
}

async function fishFor(kind: FishKind, species: string, dev: URLSearchParams | null, pity: GameState['pity']): Promise<void> {
  const { hud, modals } = services();
  const stage = fishingStage();
  const how = await castLine(
    hud,
    modals,
    kind,
    () => {
      const next = cast({ ...store.state, pity }, now());
      if (!next) return false;
      store.set(next);
      return true;
    },
    () => castsLine(store.state, now()),
    () => store.state.fishTickets,
  );
  if (how === null) return;
  if (how !== 'bite') {
    logEvent('fish', how);
    sfx.cancel();
    await stage?.lost();
    await think(hud, modals, [how === 'early' ? 'Troppo presto: il pesce si è spaventato.' : 'Troppo tardi: è scappato!']);
    return;
  }
  stage?.hooked();
  logEvent('fish', `bite ${kind}`);
  await think(hud, modals, [`${FISH_NAME[kind]} ha abboccato!`, `Per tirarlo su: ${FISH[kind].quizzes} risposte giuste${FISH[kind].mistakes ? ` (puoi sbagliarne ${FISH[kind].mistakes})` : ''}.`]);
  await reelIn(kind, species, { title: 'Lago delle ricette', log: 'fish', preso: Boolean(dev?.has('preso')), stage });
}

/**
 * The quizzes of something on the hook (a fish, or a part of the boat at the canal's mouth): the
 * answers count like any quiz of the day; `onLanded` adds what it brings when it is landed. Null
 * when the questions did not load or she left the quiz.
 */
export async function hookQuiz(
  kind: FishKind,
  how: { readonly title: string; readonly subtitle: string; readonly preso: boolean; readonly result?: readonly [string, string] },
  onLanded: (s: GameState) => GameState,
): Promise<boolean | null> {
  const { hud, modals } = services();
  const need = FISH[kind].quizzes;
  const bank = await loadBank().catch(() => null);
  if (!bank) {
    await think(hud, modals, ['Le domande non si caricano…', 'La prima volta serve internet: poi funziona anche offline.']);
    return null;
  }
  const review = statsView(store.state, now(), bank.chapters).review.map((t) => t.chapter);
  const questions = buildMixed(bank, review, Math.random, need, Math.ceil(need / 2));
  let got = false;
  const grade = await runQuiz(hud, modals, {
    mode: 'practice',
    title: how.title,
    subtitle: how.subtitle,
    questions,
    onFinish: (g) => {
      // the answers count like any other quiz of the day, landed or not
      let s = addQuizAnswers(recordAnswers(store.state, g.byChapter, now()), questions.length);
      const answers = questions.map((_, i) => i >= g.errors);
      got = landed(kind, answers) || how.preso;
      if (got) s = onLanded(s);
      store.set(s);
      return got ? (how.result?.[0] ?? 'Preso!') : (how.result?.[1] ?? 'Il pesce è scappato…');
    },
  });
  return grade ? got : null;
}

/** The quizzes of a fish on the hook, and what it brings: the same at the lake and in the deep. */
export async function reelIn(
  kind: FishKind,
  species: string,
  how: { readonly title: string; readonly log: 'fish' | 'deep'; readonly preso: boolean; readonly stage: ReturnType<typeof fishingStage> | null },
): Promise<void> {
  const { hud, modals } = services();
  const { stage } = how;
  const got = await hookQuiz(kind, { title: how.title, subtitle: `${FISH_NAME[kind]}: ${FISH[kind].quizzes} risposte giuste per tirarlo su.`, preso: how.preso }, (s) => {
    const r = catchFish(s, Math.random);
    const size = drawSize(species, Math.random);
    const b = recordCatch(r.state, species, { size, day: dayKey(now()) });
    lastCatch = { ...r, first: b.first, record: b.record, size, complete: b.complete };
    return recordCatchForQuests(b.state, gameNow());
  });
  if (got === null) return;
  if (!got || !lastCatch) {
    logEvent(how.log, `escaped ${kind}`);
    await stage?.lost();
    await think(hud, modals, ['La lenza si è spezzata: il pesce è scappato.', 'Riprova, i pesci non vanno lontano.']);
    return;
  }
  const r = lastCatch;
  lastCatch = null;
  logEvent(how.log, `caught ${kind} ${species} ${r.got.length}`);
  const sp = ALL_FISH.find((x) => x.id === species);
  const name = sp?.name ?? FISH_NAME[kind];
  // two collections caught together: first the fish, out of the water (no box)...
  await stage?.landed();
  await unbox(hud, modals, { name: r.first ? `Nuovo! ${name}` : `${name}!`, image: fishImage(species, kind), note: `${r.size} cm${r.record && !r.first ? ' · il tuo record!' : ''}. Ha qualcosa in bocca…`, aura: AURA[kind], nobox: true });
  if (r.first && sp) await think(hud, modals, [sp.note, 'L’ho segnato nel Bestiario.']);
  // ...then what it had in its mouth: each piece its own moment, sparkling when it is new
  const mine = store.state.books.pieces;
  const mouth = { closed: fishImage(species, kind), open: fishImage(species, kind) };
  for (const g of r.got) {
    const [book, page] = g.piece.split(':');
    const b = BOOKS.find((x) => x.id === book);
    const have = mine.filter((p) => p.startsWith(`${book}:${page}:`)).length;
    const where = `${b?.title ?? ''} · pagina ${Number(page) + 1}`;
    if (g.duplicate) await unbox(hud, modals, { name: 'Il pesce aveva in bocca un pezzo di pagina che avevi già…', image: spriteUrl('ui', 'bookFragment'), box: mouth, spit: true, note: `${where}. Peccato! +${DUPLICATE_COINS} monetine.` });
    else await unbox(hud, modals, { name: 'Sembra che il pesce avesse in bocca un pezzo nuovo del ricettario!', image: spriteUrl('ui', 'bookFragment'), box: mouth, spit: true, note: `${where}: ${have}/${PIECES_PER_PAGE} pezzi.`, aura: 'rara' });
  }
  if (r.complete) await unbox(hud, modals, { name: 'Bestiario completo!', image: spriteUrl('furniture', 'lakeAquarium') || fishImage(species, kind), note: 'Hai pescato tutti i pesci del lago! Nello zaino c’è un acquario: lo metti dove vuoi con Arreda.', aura: 'leggendaria' });
  const title = (id: string) => ALL_RECIPES.find((x) => x.id === id)?.title ?? id;
  for (const recipe of r.pages) await unbox(hud, modals, { name: `Pagina completa: ${title(recipe)}!`, image: spriteUrl('dishes', recipe), note: 'Una ricetta nuova nel Ricettario: gli ingredienti si ordinano con la spesa.' });
  for (const id of r.books) {
    const b = BOOKS.find((x) => x.id === id);
    if (b) await unbox(hud, modals, { name: `${b.title}: libro completo!`, image: spriteUrl('ui', `book-${id}`), note: 'Nello zaino c’è un regalo a tema: lo metti dove vuoi con Arreda.', aura: 'leggendaria' });
  }
}

let lastCatch: (ReturnType<typeof catchFish> & { first: boolean; record: boolean; size: number; complete: boolean }) | null = null;

/** The drawing of a species, or the one of its rarity until it has its own. */
export function fishImage(species: string, kind: FishKind): string {
  return spriteUrl('fish', species) || spriteUrl('ui', `fish-${kind}`);
}

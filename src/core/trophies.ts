import type { PieceSprite } from '../art/furniture';
import { ROOMS } from '../world/rooms';
import { placeNear, registerPiece } from './catalog';
import { PASS_MAX_ERRORS } from './economy';
import { homeOf } from './home';
import { QUIZ_GOAL, type GameState } from './state';
import { streakOf } from './streak';
import { dayKey } from './time';
import { hasSprite } from '../art/sprites';
import { FISH_SPECIES } from '../content/fish';
import { BOOKS, booksView } from './books';
import { antsComplete } from './drop';

/**
 * Trophies: the road to the licence, told by what she did. Mostly the quizzes (the heart of the
 * game), a few for cooking. Each one shows up on its pedestal in the crystal cave (the Hall of
 * Fame), reached through a portal that appears in the corridor with the first trophy.
 */
export interface Trophy {
  readonly id: string;
  readonly name: string;
  /** how to get it (shown on the empty pedestal and in the phone) */
  readonly how: string;
  readonly sprite: PieceSprite;
  readonly when: (s: GameState, today: string, recipes: readonly string[]) => boolean;
  /** the hard ones: the golden wing of the Hall of Fame */
  readonly hard?: boolean;
  /** the ones won by counting: how many she has, out of how many (same rule as `when`, tested) */
  readonly count?: Count;
}

interface Count {
  readonly unit: string;
  readonly need: number | ((recipes: readonly string[]) => number);
  readonly have: (s: GameState, today: string, recipes: readonly string[]) => number;
}

/** Chapters of the ministerial quiz listing (public/quiz/bank.json, checked by a test). */
export const QUIZ_CHAPTERS = 25;

/** A hard trophy's own drawing, or a gold cup until it is drawn. */
const art = (name: string): PieceSprite => (hasSprite('furniture', name) ? `gen:${name}` : 'gen:trophyGold') as PieceSprite;

/** The longest run of simulated exams passed one after the other. */
function passedInARow(s: GameState): number {
  let best = 0;
  let run = 0;
  for (const e of s.exams) {
    run = e.errors <= PASS_MAX_ERRORS ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return best;
}

/** The lake: species caught (the Bestiario), catches in all, pages and books fished. */
const speciesCaught = (s: GameState) => FISH_SPECIES.filter((f) => (s.bestiary.fish[f.id] ?? 0) > 0);
const catchesInAll = (s: GameState) => Object.values(s.bestiary.fish).reduce((n, x) => n + x, 0);
const lakeBooks = (s: GameState) => booksView(s).filter((b) => b.lake);

/** The most advent boxes opened in one December. */
function adventBest(s: GameState): number {
  const years = new Map<string, number>();
  for (const d of s.advent) years.set(d.slice(0, 4), (years.get(d.slice(0, 4)) ?? 0) + 1);
  return Math.max(0, ...years.values());
}
/** All 24 advent boxes opened in the same December. */
export const fullAdvent = (s: GameState): boolean => adventBest(s) >= 24;

const quizzes = (s: GameState) => s.quizTotal ?? 0;
const bestRun = (s: GameState, today: string) => streakOf(s.streakDays, today, s.jokerGifts).best;
const dishes = (s: GameState) => Object.values(s.cookBook).reduce((n, r) => n + r.times, 0);
const threeStars = (s: GameState, recipes: readonly string[]) => recipes.filter((id) => (s.cookBook[id]?.best ?? 0) >= 3).length;
const fullChapters = (s: GameState) => Object.values(s.chapterRight ?? {}).filter((n) => n >= 50).length;
const cleanDays = (s: GameState) => Object.values(s.chores).filter((ids) => ids.includes('pulire')).length;

export const TROPHIES: readonly Trophy[] = [
  { id: 'prima-scheda', name: 'Prima scheda', how: 'Fai la tua prima scheda della patente.', sprite: 'gen:trophyBronze', when: (s) => s.schede.length > 0 },
  { id: 'scheda-perfetta', name: 'Scheda perfetta', how: 'Una scheda della patente senza nessun errore.', sprite: 'gen:trophyGold', when: (s) => s.schede.some((x) => x.errors === 0) },
  { id: 'esame-superato', name: 'Esame simulato superato', how: `Supera un esame simulato (al massimo ${PASS_MAX_ERRORS} errori).`, sprite: 'gen:keyTrophy', when: (s) => s.exams.some((x) => x.errors <= PASS_MAX_ERRORS) },
  { id: 'cento-quiz', name: '100 quiz', how: 'Rispondi a 100 quiz in tutto.', sprite: 'gen:tCone', count: { unit: 'quiz', need: 100, have: quizzes }, when: (s) => (s.quizTotal ?? 0) >= 100 },
  { id: 'cinquecento-quiz', name: '500 quiz', how: 'Rispondi a 500 quiz in tutto.', sprite: 'gen:tWheel', count: { unit: 'quiz', need: 500, have: quizzes }, when: (s) => (s.quizTotal ?? 0) >= 500 },
  { id: 'sette-giorni', name: '7 giorni di fila', how: `Fai i ${QUIZ_GOAL} quiz del giorno per 7 giorni di fila.`, sprite: 'gen:rosette', count: { unit: 'giorni', need: 7, have: bestRun }, when: (s, today) => streakOf(s.streakDays, today, s.jokerGifts).best >= 7 },
  { id: 'trenta-giorni', name: '30 giorni di fila', how: `Fai i ${QUIZ_GOAL} quiz del giorno per 30 giorni di fila.`, sprite: 'gen:tCar', count: { unit: 'giorni', need: 30, have: bestRun }, when: (s, today) => streakOf(s.streakDays, today, s.jokerGifts).best >= 30 },
  { id: 'tre-stelle', name: 'Tre stelle in cucina', how: 'Cucina un piatto con 3 stelle.', sprite: 'gen:medal', when: (s) => Object.values(s.cookBook).some((r) => r.best >= 3) },
  { id: 'dieci-piatti', name: 'Dieci piatti', how: 'Cucina 10 piatti.', sprite: 'gen:trophySilver', count: { unit: 'piatti', need: 10, have: dishes }, when: (s) => Object.values(s.cookBook).reduce((n, r) => n + r.times, 0) >= 10 },
  { id: 'tutte-ricette', name: 'Chef di casa', how: 'Tutte le ricette con 3 stelle.', sprite: 'gen:tSignCup', count: { unit: 'ricette', need: (r) => r.length, have: (s, _t, r) => threeStars(s, r) }, when: (s, _t, recipes) => recipes.length > 0 && recipes.every((id) => (s.cookBook[id]?.best ?? 0) >= 3) },
  // the lake (each with its drawing once it is there: a gold cup until then)
  { id: 'primo-pesce', name: 'Primo pesce', how: 'Pesca la tua prima creatura del lago.', sprite: art('tFirstFish'), when: (s) => catchesInAll(s) > 0 },
  { id: 'pagina-lago', name: 'Pagina dal lago', how: 'Completa una pagina di ricetta pescando al lago.', sprite: art('tLakePage'), when: (s) => lakeBooks(s).some((b) => b.pages.some((p) => p.open)) },
  { id: 'mezzo-bestiario', name: 'Mezzo Bestiario', how: 'Pesca 20 creature diverse.', sprite: art('tHalfBestiary'), count: { unit: 'creature', need: 20, have: (s) => speciesCaught(s).length }, when: (s) => speciesCaught(s).length >= 20 },
  { id: 'leggendario', name: 'Leggendario!', how: 'Pesca una creatura leggendaria.', sprite: art('tLegendFish'), when: (s) => speciesCaught(s).some((f) => f.kind === 'leggendario') },
  // the ants (10/12): until its drawing, the statuette of the jar ant (every everyday trophy has its own)
  { id: 'storia-formiche', name: 'La storia delle formiche', how: 'Porta la Goccia alla regina delle formiche.', sprite: (hasSprite('furniture', 'tAntStory') ? 'gen:tAntStory' : 'gen:antJar') as PieceSprite, when: antsComplete },
  // the hard ones: completism and endgame (rewards to come: for now the statue)
  { id: 'mille-quiz', hard: true, name: 'Mille quiz', how: 'Rispondi a 1000 quiz in tutto.', sprite: art('tThousand'), count: { unit: 'quiz', need: 1000, have: quizzes }, when: (s) => (s.quizTotal ?? 0) >= 1000 },
  { id: 'esame-perfetto', hard: true, name: 'Esame perfetto', how: 'Un esame simulato senza nessun errore.', sprite: art('tPerfectExam'), when: (s) => s.exams.some((x) => x.errors === 0) },
  { id: 'cinque-di-fila', hard: true, name: 'Cinque di fila', how: "Supera 5 esami simulati uno dopo l'altro, senza bocciature in mezzo.", sprite: art('tFiveRow'), count: { unit: 'esami', need: 5, have: passedInARow }, when: (s) => passedInARow(s) >= 5 },
  { id: 'enciclopedia', hard: true, name: 'Enciclopedia della strada', how: `In tutti i ${QUIZ_CHAPTERS} capitoli, 50 risposte giuste.`, sprite: art('tEncyclopedia'), count: { unit: 'capitoli', need: QUIZ_CHAPTERS, have: fullChapters }, when: (s) => Object.values(s.chapterRight ?? {}).filter((n) => n >= 50).length >= QUIZ_CHAPTERS },
  { id: 'sessanta-giorni', hard: true, name: 'Sessanta giorni', how: `Fai i ${QUIZ_GOAL} quiz e una scheda per 60 giorni di fila.`, sprite: art('tSixty'), count: { unit: 'giorni', need: 60, have: bestRun }, when: (s, today) => streakOf(s.streakDays, today, s.jokerGifts).best >= 60 },
  { id: 'corriere', hard: true, name: 'Corriere instancabile', how: 'Consegna 50 ordini di Patentino Delivery.', sprite: art('tCourier'), count: { unit: 'ordini', need: 50, have: (s) => s.deliveriesTotal }, when: (s) => s.deliveriesTotal >= 50 },
  { id: 'avvento-completo', hard: true, name: 'Avvento completo', how: "Apri tutte le 24 caselle dell'Avvento nello stesso dicembre.", sprite: art('tAdvent'), count: { unit: 'caselle', need: 24, have: adventBest }, when: fullAdvent },
  { id: 'casa-splendente', hard: true, name: 'Casa splendente', how: "Passa l'aspirapolvere in 30 giorni diversi.", sprite: art('tSparkle'), count: { unit: 'giorni', need: 30, have: cleanDays }, when: (s) => Object.values(s.chores).filter((ids) => ids.includes('pulire')).length >= 30 },
  { id: 'bestiario-completo', hard: true, name: 'Bestiario completo', how: `Pesca tutte le ${FISH_SPECIES.length} creature del lago.`, sprite: art('tFullBestiary'), count: { unit: 'creature', need: FISH_SPECIES.length, have: (s) => speciesCaught(s).length }, when: (s) => speciesCaught(s).length === FISH_SPECIES.length },
  { id: 'biblioteca-lago', hard: true, name: 'Biblioteca del lago', how: 'Completa tutti i libri di ricette del lago.', sprite: art('tLakeLibrary'), count: { unit: 'libri', need: () => BOOKS.filter((b) => b.lake).length, have: (s) => lakeBooks(s).filter((b) => b.complete).length }, when: (s) => lakeBooks(s).every((b) => b.complete) },
  { id: 'pescatrice', hard: true, name: 'Pescatrice instancabile', how: 'Pesca 200 creature in tutto, doppioni compresi.', sprite: art('tAngler'), count: { unit: 'creature', need: 200, have: catchesInAll }, when: (s) => catchesInAll(s) >= 200 },
  { id: 'degna-regina', hard: true, name: 'Degna di una regina', how: 'Arreda la sala degli ospiti della regina fino al suo giudizio più alto.', sprite: art('tQueenWorthy'), when: (s) => s.colony.tier >= 4 },
];

/** How far she is from a counted trophy (capped at the goal); null for the one-off ones. */
export function trophyProgress(state: GameState, id: string, today: string, recipes: readonly string[]): { have: number; need: number; unit: string } | null {
  const c = TROPHIES.find((t) => t.id === id)?.count;
  if (!c) return null;
  const need = typeof c.need === 'function' ? c.need(recipes) : c.need;
  return { have: Math.min(need, c.have(state, today, recipes)), need, unit: c.unit };
}

for (const t of TROPHIES) registerPiece(t.sprite, t.name, { layer: 'surface', interact: `trofeo:${t.id}` });

export const PORTAL: PieceSprite = 'gen:portal0';
registerPiece(PORTAL, 'Portale magico', { w: 2, interact: 'portale', light: { r: 30, cx: 16, cy: 20 } });

/** Where the portal appears: in the corridor, right as she comes in, against the wall under the
 *  painting; if that spot is taken, the free spot closest to it that keeps the room working. */
export const PORTAL_SPOT = { room: 'corridoio', x: 7, y: 3 } as const;
function withPortal(state: GameState): GameState {
  const home = homeOf(state.home, ROOMS);
  if ([...home.placed, ...home.backpack, ...state.parcels].some((p) => p.sprite === PORTAL)) return state;
  return placeNear(state, { uid: `${PORTAL}#1`, sprite: PORTAL }, PORTAL_SPOT);
}

/** Adds the trophies won; `newly` lists them (to celebrate once). The first one opens the portal. */
export function checkTrophies(state: GameState, now: Date, recipes: readonly string[]): { state: GameState; newly: string[] } {
  const today = dayKey(now);
  const newly = TROPHIES.filter((t) => !state.trophies.includes(t.id) && t.when(state, today, recipes)).map((t) => t.id);
  if (!newly.length) return { state, newly };
  const s = { ...state, trophies: [...state.trophies, ...newly] };
  return { state: withPortal(s), newly };
}

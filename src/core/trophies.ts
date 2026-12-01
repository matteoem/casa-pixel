import type { PieceSprite } from '../art/furniture';
import { ROOMS } from '../world/rooms';
import type { RoomDef } from '../world/types';
import { markNew, registerPiece } from './catalog';
import { PASS_MAX_ERRORS } from './economy';
import { homeOf, placeItem, placementProblem } from './home';
import type { GameState } from './state';
import { streakOf } from './streak';
import { dayKey } from './time';
import { hasSprite } from '../art/sprites';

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

/** All 24 advent boxes opened in the same December. */
function fullAdvent(s: GameState): boolean {
  const years = new Map<string, number>();
  for (const d of s.advent) years.set(d.slice(0, 4), (years.get(d.slice(0, 4)) ?? 0) + 1);
  return [...years.values()].some((n) => n >= 24);
}

export const TROPHIES: readonly Trophy[] = [
  { id: 'prima-scheda', name: 'Prima scheda', how: 'Fai la tua prima scheda della patente.', sprite: 'gen:trophyBronze', when: (s) => s.schede.length > 0 },
  { id: 'scheda-perfetta', name: 'Scheda perfetta', how: 'Una scheda della patente senza nessun errore.', sprite: 'gen:trophyGold', when: (s) => s.schede.some((x) => x.errors === 0) },
  { id: 'esame-superato', name: 'Esame simulato superato', how: `Supera un esame simulato (al massimo ${PASS_MAX_ERRORS} errori).`, sprite: 'gen:keyTrophy', when: (s) => s.exams.some((x) => x.errors <= PASS_MAX_ERRORS) },
  { id: 'cento-quiz', name: '100 quiz', how: 'Rispondi a 100 quiz in tutto.', sprite: 'gen:tCone', when: (s) => (s.quizTotal ?? 0) >= 100 },
  { id: 'cinquecento-quiz', name: '500 quiz', how: 'Rispondi a 500 quiz in tutto.', sprite: 'gen:tWheel', when: (s) => (s.quizTotal ?? 0) >= 500 },
  { id: 'sette-giorni', name: '7 giorni di fila', how: 'Fai i 10 quiz del giorno per 7 giorni di fila.', sprite: 'gen:rosette', when: (s, today) => streakOf(s.streakDays, today).best >= 7 },
  { id: 'trenta-giorni', name: '30 giorni di fila', how: 'Fai i 10 quiz del giorno per 30 giorni di fila.', sprite: 'gen:tCar', when: (s, today) => streakOf(s.streakDays, today).best >= 30 },
  { id: 'tre-stelle', name: 'Tre stelle in cucina', how: 'Cucina un piatto con 3 stelle.', sprite: 'gen:medal', when: (s) => Object.values(s.cookBook).some((r) => r.best >= 3) },
  { id: 'dieci-piatti', name: 'Dieci piatti', how: 'Cucina 10 piatti.', sprite: 'gen:trophySilver', when: (s) => Object.values(s.cookBook).reduce((n, r) => n + r.times, 0) >= 10 },
  { id: 'tutte-ricette', name: 'Chef di casa', how: 'Tutte le ricette con 3 stelle.', sprite: 'gen:tSignCup', when: (s, _t, recipes) => recipes.length > 0 && recipes.every((id) => (s.cookBook[id]?.best ?? 0) >= 3) },
  // the hard ones: completism and endgame (rewards to come: for now the statue)
  { id: 'mille-quiz', hard: true, name: 'Mille quiz', how: 'Rispondi a 1000 quiz in tutto.', sprite: art('tThousand'), when: (s) => (s.quizTotal ?? 0) >= 1000 },
  { id: 'esame-perfetto', hard: true, name: 'Esame perfetto', how: 'Un esame simulato senza nessun errore.', sprite: art('tPerfectExam'), when: (s) => s.exams.some((x) => x.errors === 0) },
  { id: 'cinque-di-fila', hard: true, name: 'Cinque di fila', how: "Supera 5 esami simulati uno dopo l'altro, senza bocciature in mezzo.", sprite: art('tFiveRow'), when: (s) => passedInARow(s) >= 5 },
  { id: 'enciclopedia', hard: true, name: 'Enciclopedia della strada', how: `In tutti i ${QUIZ_CHAPTERS} capitoli, 50 risposte giuste.`, sprite: art('tEncyclopedia'), when: (s) => Object.values(s.chapterRight ?? {}).filter((n) => n >= 50).length >= QUIZ_CHAPTERS },
  { id: 'sessanta-giorni', hard: true, name: 'Sessanta giorni', how: 'Fai i 10 quiz e una scheda per 60 giorni di fila.', sprite: art('tSixty'), when: (s, today) => streakOf(s.streakDays, today).best >= 60 },
  { id: 'corriere', hard: true, name: 'Corriere instancabile', how: 'Consegna 50 ordini di Patentino Delivery.', sprite: art('tCourier'), when: (s) => s.deliveriesTotal >= 50 },
  { id: 'avvento-completo', hard: true, name: 'Avvento completo', how: "Apri tutte le 24 caselle dell'Avvento nello stesso dicembre.", sprite: art('tAdvent'), when: fullAdvent },
  { id: 'casa-splendente', hard: true, name: 'Casa splendente', how: "Passa l'aspirapolvere in 30 giorni diversi.", sprite: art('tSparkle'), when: (s) => Object.values(s.chores).filter((ids) => ids.includes('pulire')).length >= 30 },
];

for (const t of TROPHIES) registerPiece(t.sprite, t.name, { layer: 'surface', interact: `trofeo:${t.id}` });

export const PORTAL: PieceSprite = 'gen:portal0';
registerPiece(PORTAL, 'Portale magico', { w: 2, interact: 'portale', light: { r: 30, cx: 16, cy: 20 } });

/** Where the portal appears: in the corridor, right as she comes in, against the wall under the
 *  painting; if that spot is taken, the free spot closest to it that keeps the room working. */
export const PORTAL_SPOT = { room: 'corridoio', x: 7, y: 3 } as const;
function withPortal(state: GameState): GameState {
  const home = homeOf(state.home, ROOMS);
  if ([...home.placed, ...home.backpack, ...state.parcels].some((p) => p.sprite === PORTAL)) return state;
  const def = ROOMS[PORTAL_SPOT.room] as RoomDef;
  const item = { uid: `${PORTAL}#1`, sprite: PORTAL };
  const spots: { x: number; y: number }[] = [];
  for (let y = 0; y < def.height; y++) for (let x = 0; x < def.width; x++) spots.push({ x, y });
  const far = (p: { x: number; y: number }) => Math.abs(p.x - PORTAL_SPOT.x) + Math.abs(p.y - PORTAL_SPOT.y);
  spots.sort((a, b) => far(a) - far(b));
  const spot = spots.find((p) => placementProblem(def, home, item, p.x, p.y, ROOMS) === null);
  // no room at all: it waits in the backpack
  if (spot) return { ...state, home: placeItem(home, item, PORTAL_SPOT.room, spot.x, spot.y) };
  return markNew({ ...state, home: { ...home, backpack: [...home.backpack, item] } }, item.uid);
}

/** Adds the trophies won; `newly` lists them (to celebrate once). The first one opens the portal. */
export function checkTrophies(state: GameState, now: Date, recipes: readonly string[]): { state: GameState; newly: string[] } {
  const today = dayKey(now);
  const newly = TROPHIES.filter((t) => !state.trophies.includes(t.id) && t.when(state, today, recipes)).map((t) => t.id);
  if (!newly.length) return { state, newly };
  const s = { ...state, trophies: [...state.trophies, ...newly] };
  return { state: withPortal(s), newly };
}

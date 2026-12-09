import { hasSprite, spriteUrl } from '../art/sprites';
import { furnitureDataUrl } from '../art/textures';
import type { PieceSprite } from '../art/furniture';
import { sfx } from '../audio/sfx';
import { BOAT_LINES, BOAT_STAGE_NAMES, PART_NAMES } from '../content/boat';
import { FLAVOR } from '../content/flavor';
import { BOAT_STAGES, boatSprite, boatThought, hasIdea, lookAtBoat, partAt, repairBoat, seeCanal, takePart, type BoatPart } from '../core/boat';
import { FISH, cast, castsLeft } from '../core/books';
import { castsLine } from '../core/deep';
import type { GameState } from '../core/state';
import { services } from '../services';
import { choose, think } from '../ui/overlays';
import { unbox } from '../ui/unbox';
import { CANAL_MOUTH, CANAL_REEDS } from '../world/lake';
import { goFishing, hookQuiz } from './fishing';
import { castLine, fishingStage } from './fishingCast';
import { logEvent } from './log';
import { now, store } from './store';
import { DEV_TOOLS } from '../devTools';

/**
 * The boat at the pier and its parts, found in the world (decided 8/12 with the developer, "La barca
 * diegetica" in reference/docs/lago-ricette.md; core/boat.ts decides, content/boat.ts says).
 */

/** The boat's drawing now (the scene draws it with this). */
export function boatPiece(): PieceSprite {
  return boatSprite(store.state.boat.stage, (name) => hasSprite('furniture', name)) as PieceSprite;
}

const PART_SPRITES: Record<BoatPart, string> = { planks: 'partPlanks', wax: 'partWax', motor: 'partMotor', hook: 'partHook' };
/** shortcut: a little shape in code while a part has no drawing yet (Claude is generating them, 8/12) */
const PART_FALLBACK: Record<BoatPart, (g: CanvasRenderingContext2D) => void> = {
  planks: (g) => {
    for (const [y, c] of [[4, '#9a6a3e'], [8, '#b07c48'], [12, '#8a5c34']] as const) {
      g.fillStyle = '#3b2418';
      g.fillRect(1, y - 1, 14, 4);
      g.fillStyle = c;
      g.fillRect(2, y, 12, 2);
    }
  },
  wax: (g) => {
    g.fillStyle = '#3b2418';
    g.fillRect(3, 5, 10, 8);
    g.fillStyle = '#e8b64a';
    g.fillRect(4, 6, 8, 6);
    g.fillStyle = '#f6d98a';
    g.fillRect(5, 7, 3, 2);
  },
  motor: (g) => {
    g.fillStyle = '#3b2418';
    g.fillRect(3, 2, 9, 9);
    g.fillRect(6, 10, 3, 5);
    g.fillStyle = '#7a8a8c';
    g.fillRect(4, 3, 7, 7);
    g.fillStyle = '#a0522d';
    g.fillRect(5, 4, 2, 2);
  },
  hook: (g) => {
    g.fillStyle = '#3b2418';
    g.fillRect(7, 1, 3, 10);
    g.fillRect(3, 9, 3, 5);
    g.fillRect(4, 12, 6, 3);
    g.fillStyle = '#9a7a5a';
    g.fillRect(8, 2, 1, 8);
    g.fillRect(4, 10, 1, 3);
    g.fillRect(5, 13, 4, 1);
  },
};
const fallbacks = new Map<BoatPart, string>();

/** A part's picture for its celebration: its drawing, else the little shape in code. */
function partImage(part: BoatPart): string {
  const url = spriteUrl('furniture', PART_SPRITES[part]);
  if (url) return url;
  if (!fallbacks.has(part)) {
    const c = document.createElement('canvas');
    c.width = c.height = 16;
    const g = c.getContext('2d');
    if (g) PART_FALLBACK[part](g);
    fallbacks.set(part, c.toDataURL());
  }
  return fallbacks.get(part)!;
}

/** the idea just came: its lines, logged once */
async function ideaCame(): Promise<void> {
  const { hud, modals } = services();
  logEvent('boat', 'idea');
  await think(hud, modals, BOAT_LINES.idea);
}

/**
 * A on the boat at the pier: the first time her look at it (and the idea, if she has seen the
 * canal), then what she thinks now: what is still missing, said vaguely (more clearly after a
 * couple of days stuck), or, with the parts in hand, a question before paying to fit them.
 */
export async function atBoat(): Promise<void> {
  const { hud, modals } = services();
  if (!store.state.boat.seen) {
    const look = lookAtBoat(store.state, now());
    store.set(look.state);
    logEvent('boat', 'seen');
    await think(hud, modals, FLAVOR.barcaLago ?? []);
    if (look.idea) await ideaCame();
    return;
  }
  const t = boatThought(store.state, now());
  if (t.kind === 'trawler') return void (await think(hud, modals, BOAT_LINES.channel));
  if (t.kind === 'looking') return void (await think(hud, modals, BOAT_LINES.looking));
  if (t.kind === 'tomorrow') return void (await think(hud, modals, [BOAT_LINES.tomorrow[t.stage - 1] ?? BOAT_LINES.channel[0]]));
  if (t.kind === 'missing') {
    logEvent('boat', `lack ${t.stage}`);
    await think(hud, modals, t.missing.map((p) => BOAT_LINES.need[p][t.clear ? 'clear' : 'vague']));
    return;
  }
  // with the parts in hand: fitting them costs coins (the one step that is not in the world)
  const what = BOAT_STAGE_NAMES[t.stage - 1];
  await think(hud, modals, [BOAT_LINES.ready[t.stage - 1] ?? '']);
  if (t.missingCoins) {
    logEvent('boat', `coins ${t.stage}`);
    await think(hud, modals, [`Per montarli servono ${t.coins} monetine: me ne mancano ${t.missingCoins}.`]);
    return;
  }
  const ok = await choose(hud, modals, `Rimetto a posto ${what}? Costa ${t.coins} monetine.`, ['Sì', 'Non ora']);
  if (ok !== 0) return;
  const done = repairBoat(store.state, now());
  if (!done) return;
  store.set(done);
  logEvent('boat', `stage ${t.stage}`);
  sfx.purchase();
  // a gift-level moment; the trawler, the last stage, a big one (Art Bible §7)
  const last = t.stage === BOAT_STAGES.length;
  await unbox(hud, modals, {
    name: BOAT_LINES.done[t.stage - 1] ?? '',
    image: furnitureDataUrl(boatPiece()),
    note: `${t.coins} monetine`,
    nobox: true,
    ...(last ? { aura: 'leggendaria' } : {}),
  });
  if (last) await think(hud, modals, BOAT_LINES.channel);
}

/** a part found: kept, and its moment (the planks before the idea: she keeps them anyway) */
async function partFound(part: BoatPart): Promise<void> {
  const { hud, modals } = services();
  logEvent('boat', `part ${part}`);
  sfx.sparkle();
  const note = part === 'planks' && !hasIdea(store.state) ? BOAT_LINES.found.planksNoIdea : BOAT_LINES.found[part];
  await unbox(hud, modals, { name: PART_NAMES[part], image: partImage(part), note, nobox: true });
}

/** The part waiting in the water at this tile of the lake, if it is the canal's mouth. */
export function mouthPart(x: number, y: number): BoatPart | null {
  if (x < CANAL_MOUTH.x0 || x > CANAL_MOUTH.x1 || y < CANAL_MOUTH.y0 || y > CANAL_MOUTH.y1) return null;
  return partAt(store.state, 'mouth');
}

/**
 * A cast at the canal's mouth while a part waits there: the same cast as a fish (a cast spent, the
 * "!"), then the quizzes of an uncommon fish to pull it up. Out of casts: the usual way (a ticket,
 * or tomorrow), and then a fish (shortcut: a ticket used here casts for a fish, not the part).
 */
export async function fishPart(part: BoatPart): Promise<void> {
  if (castsLeft(store.state, now()) <= 0) return goFishing();
  const { hud, modals } = services();
  const stage = fishingStage();
  try {
    const how = await castLine(
      hud,
      modals,
      'noncomune',
      () => {
        const next = cast(store.state, now());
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
      await think(hud, modals, how === 'early' ? BOAT_LINES.early : BOAT_LINES.late);
      return;
    }
    stage?.hooked();
    logEvent('fish', `bite ${part}`);
    await think(hud, modals, part === 'motor' ? BOAT_LINES.hooked.motor : BOAT_LINES.hooked.planks);
    const dev = DEV_TOOLS ? new URLSearchParams(window.location.search) : null;
    const got = await hookQuiz(
      'noncomune',
      { title: 'Lago delle ricette', subtitle: `Qualcosa di pesante: ${FISH.noncomune.quizzes} risposte giuste per tirarlo su.`, preso: Boolean(dev?.has('preso')), result: ['Preso!', 'È tornato giù…'] },
      (s: GameState) => takePart(s, part, now()),
    );
    if (got === null) return;
    if (!got) {
      logEvent('fish', `escaped ${part}`);
      await stage?.lost();
      await think(hud, modals, BOAT_LINES.lost);
      return;
    }
    await stage?.landed();
    await partFound(part);
  } finally {
    stage?.reset();
  }
}

/** She crossed the bridge on foot: the first time, its line (and the idea, if she has seen the boat). */
export async function crossBridge(): Promise<void> {
  const r = seeCanal(store.state, now(), 'bridge');
  if (r.state === store.state) return;
  store.set(r.state);
  if (!r.bridgeFirst) return;
  logEvent('boat', 'bridge');
  const { hud, modals } = services();
  await think(hud, modals, BOAT_LINES.bridge);
  if (r.idea) await ideaCame();
}

/**
 * A on the things of the lake that hold a part of the boat, or tell of the canal: the canal's reeds,
 * the hive (the wax), the bucket on the pier (the hook). Null: nothing for the boat here (their
 * usual words).
 */
export function boatInteraction(id: string): Promise<void> | null {
  const { hud, modals } = services();
  if (id === CANAL_REEDS) {
    return (async () => {
      const r = seeCanal(store.state, now(), 'reeds');
      store.set(r.state);
      await think(hud, modals, FLAVOR.canneCanale ?? []);
      if (r.idea) await ideaCame();
    })();
  }
  const place = id === 'arniaLago' ? 'hive' : id === 'secchioLago' ? 'bucket' : null;
  const part = place && partAt(store.state, place);
  if (!part) return null;
  return (async () => {
    await think(hud, modals, place === 'hive' ? BOAT_LINES.hive : BOAT_LINES.bucket);
    store.set(takePart(store.state, part, now()));
    await partFound(part);
  })();
}

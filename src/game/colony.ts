/**
 * The Island and the Prato Alto, as she plays them (decided 8/12): the stump's crack (a magic
 * portion, the same as the museum's), the materials picked with A, the Decana who tells the
 * story and asks for the next stage of the colony (core/colony.ts decides). The scene does the
 * moving (scenes/HouseScene.ts); this decides and talks. All the lines are drafts
 * (content/colony.ts).
 */
import { furnitureDataUrl } from '../art/textures';
import { hasSprite, spriteUrl } from '../art/sprites';
import type { PieceSprite } from '../art/furniture';
import { sfx } from '../audio/sfx';
import { COLONY_DONE, COLONY_LOOK, elderMeadow, COLONY_STAGE_NAMES, ELDER_DONE, ELDER_NEWS, ELDER_STORY, ELDER_TOMORROW, elderAsks, ISLAND_LINES, MATERIAL_WORDS } from '../content/colony';
import { buildStage, COLONY_STAGES, colonySprite, MATERIALS, materialsOut, meadowToday, nextStage, pickMaterial, type Material } from '../core/colony';
import { markTipSeen } from '../core/state';
import { services } from '../services';
import { choose, think } from '../ui/overlays';
import { unbox } from '../ui/unbox';
import { logEvent } from './log';
import { leaveMuseum, offerPortion } from './museum';
import { now, store } from './store';

const me = (lines: readonly string[]) => {
  const { hud, modals } = services();
  return think(hud, modals, lines);
};
/** the Decana speaks like the ants of the museum's entrance: her portrait, her little figure if it is missing */
const elder = (lines: readonly string[]) => {
  const { hud, modals } = services();
  const face = hasSprite('ui', 'portrait-ant-decana') ? spriteUrl('ui', 'portrait-ant-decana') : furnitureDataUrl('gen:antElder' as PieceSprite);
  return think(hud, modals, lines, face);
};

/** "2 semi e 1 rametto" */
export function matsText(mats: Readonly<Partial<Record<Material, number>>>): string {
  const parts = MATERIALS.filter((m) => (mats[m] ?? 0) > 0).map((m) => {
    const n = mats[m]!;
    return `${n} ${MATERIAL_WORDS[m][n === 1 ? 0 : 1]}`;
  });
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} e ${parts[parts.length - 1]}` : (parts[0] ?? '');
}

/** The first time a place is seen, her lines (once). */
async function firstTime(tip: string, lines: readonly string[]): Promise<void> {
  const r = markTipSeen(store.state, tip);
  if (!r.first) return;
  store.set(r.state);
  await me(lines);
}

/** Landed on the Island. */
export function islandWelcomeIfDue(): Promise<void> {
  return firstTime('isola', ISLAND_LINES.arrive);
}

/** Just in the Prato Alto. */
export function pratoWelcomeIfDue(): Promise<void> {
  return firstTime('prato', ISLAND_LINES.pratoWelcome);
}

/**
 * A at the stump's crack: true when she ate a portion (the scene shrinks her into the Prato Alto).
 * Only her look at it, then the kitchen's question if she carries a portion: an environmental
 * puzzle, nothing says what the violet light is for.
 */
export async function atStump(): Promise<boolean> {
  await me(ISLAND_LINES.stump);
  return store.state.magic.portions > 0 ? offerPortion([], 'prato') : false;
}

/** A at the crack of the Prato Alto: true when she goes out (back to her size, on the Island). */
export async function leavePrato(): Promise<boolean> {
  const go = await leaveMuseum(ISLAND_LINES.leave);
  if (go) logEvent('prato', 'out');
  return go;
}

/** A on a material out today on place `spot`: in the Zaino. */
export async function pickHere(spot: number): Promise<void> {
  const m = materialsOut(store.state, now()).find((x) => x.spot === spot);
  const next = m ? pickMaterial(store.state, spot, now()) : null;
  if (!m || !next) return;
  store.set(next);
  logEvent('material', `${m.mat} ${spot}`);
  sfx.confirm();
  const n = next.colony.mats[m.mat] ?? 0;
  services().toast(`+1 ${MATERIAL_WORDS[m.mat][0]} · nello Zaino (${n})`);
  await firstTime('materiale', [`Guarda che ${MATERIAL_WORDS[m.mat][0]}! Da piccola, sembra enorme.`, ...ISLAND_LINES.firstMaterial]);
}

/** A on the colony: how it looks now. */
export function lookAtColony(): Promise<void> {
  return me(COLONY_LOOK[store.state.colony.stage] ?? COLONY_LOOK[0]!);
}

/**
 * Talking to the Decana: the first time her story's beginning; then what the next stage needs
 * (and what she lacks), or, with everything, the question and the stage built, its piece of the
 * story; at the last stage the news of the sisters.
 */
export async function talkToElder(): Promise<void> {
  const { hud, modals } = services();
  logEvent('colony', 'talk');
  const met = markTipSeen(store.state, 'decana');
  if (met.first) {
    store.set(met.state);
    await elder(ELDER_STORY[0]!);
  }
  const next = nextStage(store.state, now());
  if (!next) return elder(ELDER_DONE);
  if (next.doneToday) return elder(ELDER_TOMORROW);
  await elder(elderAsks(next.stage, matsText(next.mats), next.quizzes, next.quizzesToday));
  if (!next.ready) {
    const lack = [
      ...(Object.keys(next.missing).length ? [matsText(next.missing)] : []),
      ...(next.missingQuizzes ? [`${next.missingQuizzes} quiz`] : []),
    ];
    logEvent('colony', `lack ${next.stage}`);
    await me([`Mi mancano ancora ${lack.join(' e ')}.`]);
    const missing = Object.keys(next.missing) as Material[];
    if (!missing.length) return;
    // what the meadow gives today and, of what she lacks, what comes up tomorrow
    const m = meadowToday(store.state, now());
    const words = (ms: readonly Material[]) => {
      const w = ms.map((x) => MATERIAL_WORDS[x][1]);
      return w.length > 1 ? `${w.slice(0, -1).join(', ')} e ${w[w.length - 1]}` : (w[0] ?? '');
    };
    const later = missing.filter((x) => !m.today.includes(x) && m.tomorrow.includes(x));
    await elder(elderMeadow(words(m.today), later.length ? words(later) : null));
    return;
  }
  const name = COLONY_STAGE_NAMES[next.stage - 1] ?? '';
  const pick = await choose(hud, modals, `Ricostruisci ${name}? (${matsText(next.mats)})`, ['Sì, ricostruiamo', 'Non ora']);
  if (pick !== 0) return;
  const built = buildStage(store.state, now());
  if (!built) return;
  store.set(built);
  logEvent('colony', `stage ${next.stage}`);
  sfx.purchase();
  const last = next.stage === COLONY_STAGES.length;
  await unbox(hud, modals, {
    name: COLONY_DONE[next.stage - 1] ?? '',
    image: furnitureDataUrl(colonySprite(next.stage) as PieceSprite),
    note: `Tappa ${next.stage} di ${COLONY_STAGES.length} della colonia`,
    nobox: true,
    ...(last ? { aura: 'leggendaria' } : {}),
  });
  await elder(ELDER_STORY[next.stage] ?? []);
  if (last) {
    await me(ELDER_NEWS.her);
    await elder(ELDER_NEWS.elder);
    await me(ELDER_NEWS.after);
    return;
  }
  const after = COLONY_STAGES[next.stage]!;
  await elder([`Domani, se ti va, tocca a ${COLONY_STAGE_NAMES[next.stage]}: servono ${matsText(after.mats)}, e ${after.quizzes} quiz fatti quel giorno.`]);
}

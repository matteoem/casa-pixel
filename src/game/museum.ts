/**
 * The ants' museum, as she plays it: the crack in the kitchen skirting board (the ant's gift the
 * first time she has a pinch of dust, then "Mangi una porzione?"), the guide ant at the entrance
 * with what is new, the cases, the way home. The scene does the moving (scenes/HouseScene.ts);
 * this decides and talks. All the lines here are drafts.
 */
import { furnitureDataUrl } from '../art/textures';
import { hasSprite, spriteUrl } from '../art/sprites';
import { sfx } from '../audio/sfx';
import { ALL_FISH, FISH_SPECIES } from '../content/fish';
import { deepOpen } from '../core/deep';
import { ALL_INSECTS, INSECTS, sizeText } from '../content/insects';
import { HALLS } from '../content/museum';
import { ANT_WORKERS, GUIDE_CONTEXT, GUIDE_FIRST } from '../content/antLore';
import { antGift, eatPortion } from '../core/magic';
import { inaugurate, museumNews } from '../core/museum';
import { services } from '../services';
import { choose, think } from '../ui/overlays';
import { unbox } from '../ui/unbox';
import { logEvent } from './log';
import { store } from './store';
import type { PieceSprite } from '../art/furniture';

/** The guide ant's face in the dialogues: her portrait once drawn, her little figure until then. */
function antFace(): string {
  return hasSprite('ui', 'portrait-ant') ? spriteUrl('ui', 'portrait-ant') : furnitureDataUrl('gen:antGuide' as PieceSprite);
}
const ant = (lines: readonly string[]) => {
  const { hud, modals } = services();
  return think(hud, modals, lines, antFace());
};
const me = (lines: readonly string[]) => {
  const { hud, modals } = services();
  return think(hud, modals, lines);
};

/**
 * A at the crack. True when she ate a portion: the scene makes her tiny and takes her in.
 * Before the first pinch of dust it is only a strange light; with the first pinch an ant comes
 * out and gives her a portion.
 */
export async function atCrack(): Promise<boolean> {
  const { hud, modals } = services();
  const s = store.state;
  if (!s.magic.gifted && s.magic.dust <= 0) {
    await me(['Una fessura nello zoccolino.', 'Da dentro viene una lucina viola… e un rumore di passettini.']);
    return false;
  }
  const gift = antGift(s);
  if (gift) {
    await ant([
      'Psst! Quaggiù!',
      'Piacere, sono la guida del Museo delle Formiche. Abitiamo qui dietro da sempre.',
      'Ti ho vista al lago: quel pizzico di polvere viola che ti è rimasto addosso è magia vera.',
      'Tieni, una porzione magica: offre la casa. Mangiala e diventi piccola abbastanza per entrare.',
    ]);
    store.set(gift);
    logEvent('museum', 'gift');
    sfx.purchase();
    await unbox(hud, modals, { name: 'Porzione magica', image: spriteUrl('ui', 'item-porzione') || spriteUrl('dishes', 'pasta-bianco'), note: 'Un ingresso al museo delle formiche · nello Zaino', aura: 'epica', nobox: true });
    await ant([
      'Le prossime te le prepari da sola: quattro pizzichi di polvere su un piatto, ai fornelli, e il piatto diventa magico.',
      'Ogni insetto che prendi al lago lascia un pizzico.',
    ]);
  }
  return offerPortion(['La lucina viola… le formiche mi aspettano.', 'Mi serve una porzione magica: quattro pizzichi di polvere su un piatto, ai fornelli.'], 'museum');
}

/**
 * In front of a magic crack (the kitchen's, the Island's stump): without a portion her `none`
 * thought; with one, "Mangi una porzione magica?" and, yes, it is eaten (one dish, one
 * shrinking). True when she ate it: the scene makes her tiny and takes her in.
 */
export async function offerPortion(none: readonly string[], log: string): Promise<boolean> {
  const { hud, modals } = services();
  const n = store.state.magic.portions;
  if (n <= 0) {
    await me(none);
    return false;
  }
  const pick = await choose(hud, modals, `Mangi una porzione magica? (${n === 1 ? 'ne hai una' : `ne hai ${n}`})`, ['Sì, mangio ✨', 'Non ora']);
  if (pick !== 0) return false;
  const next = eatPortion(store.state);
  if (!next) return false;
  store.set(next);
  logEvent(log, 'in');
  return true;
}

/** Just inside the museum: the guide ant says what is new since last time, and it goes on show. */
export async function museumWelcome(): Promise<void> {
  const first = !store.state.tipsSeen.includes('museo');
  const n = museumNews(store.state);
  const what = [n.insects.length ? `${n.insects.length} ${n.insects.length === 1 ? 'insetto nuovo' : 'insetti nuovi'}` : '', n.fish.length ? `${n.fish.length} ${n.fish.length === 1 ? 'pesce nuovo' : 'pesci nuovi'}` : '']
    .filter(Boolean)
    .join(' e ');
  const lines = [
    ...(first ? ['Benvenuta al Museo delle Formiche!', 'I pesci sono a sinistra, gli insetti a destra. Ogni creatura ha la sua vetrina.'] : ['Bentornata!']),
    what ? `Oggi inauguriamo ${what}: li trovi già nelle loro vetrine.` : 'Niente di nuovo da inaugurare, oggi. Le vetrine vuote aspettano: si riempiono col lago.',
    ...(first ? [GUIDE_FIRST, 'Quando vuoi tornare a casa, l’uscita è qui dietro di me.'] : []),
  ];
  await ant(lines);
  store.set({ ...inaugurate(store.state), tipsSeen: first ? [...store.state.tipsSeen, 'museo'] : store.state.tipsSeen });
  logEvent('museum', `news ${n.fish.length} ${n.insects.length}`);
}

/** Talking to the guide ant again. */
export async function talkToGuide(): Promise<void> {
  if (museumNews(store.state).fish.length || museumNews(store.state).insects.length) return museumWelcome();
  const fish = ALL_FISH.filter((f) => store.state.museum.shown.includes(f.id)).length;
  const bugs = ALL_INSECTS.filter((i) => store.state.museum.shown.includes(i.id)).length;
  const context = GUIDE_CONTEXT[Math.floor(Math.random() * GUIDE_CONTEXT.length)] ?? [];
  // the deep fish are counted once she can fish them (the trawler): before, the 40 of the lake
  const all = deepOpen(store.state) ? ALL_FISH.length : FISH_SPECIES.length;
  // the Minuscoli likewise, once the Island is in reach
  const allBugs = deepOpen(store.state) ? ALL_INSECTS.length : INSECTS.length;
  await ant([`Finora in mostra: ${fish} pesci su ${all} e ${bugs} insetti su ${allBugs}.`, ...context]);
}

/** An ant at work in the entrance: always her own piece of the story (content/antLore.ts), with her own face. */
export async function talkToWorker(who: string): Promise<void> {
  const w = ANT_WORKERS[who];
  if (!w) return;
  logEvent('museum', `worker ${who}`);
  const { hud, modals } = services();
  // her portrait once drawn (src/assets/sprites/ui/portrait-ant-<who>.png), her little figure until then
  const face = hasSprite('ui', `portrait-ant-${who}`) ? spriteUrl('ui', `portrait-ant-${who}`) : furnitureDataUrl(w.sprite as PieceSprite);
  await think(hud, modals, w.lines, face);
}

/** A in front of a case: what is in it, or the "?" of one still empty. */
export async function lookAtCase(id: string): Promise<void> {
  const fish = ALL_FISH.find((f) => f.id === id);
  const bug = ALL_INSECTS.find((i) => i.id === id);
  const sp = fish ?? bug;
  if (!sp) return;
  logEvent('museum', `case ${id}`);
  if (!store.state.museum.shown.includes(id)) {
    await me(['Una vetrina vuota, col cartellino «?».', sp.hint]);
    return;
  }
  const record = store.state.bestiary.records[id];
  const unit = bug?.unit;
  await me([`${sp.name} · lungo fino a ${sizeText(sp.size[1], unit)}`, ...(record ? [`Il più grande che ho preso: ${sizeText(record, unit)}.`] : []), sp.note]);
}

/** A at the plaque of a corner: its name and how much of it is on show. */
export async function readPlaque(hallId: string): Promise<void> {
  const hall = HALLS.find((h) => h.id === hallId);
  if (!hall) return;
  const shown = hall.members.filter((id) => store.state.museum.shown.includes(id)).length;
  logEvent('museum', `plaque ${hallId}`);
  await me([`«${hall.name}»`, shown === hall.members.length ? `Tutte le ${hall.members.length} vetrine piene!` : `In mostra: ${shown} su ${hall.members.length}.`]);
}

/** Leaving: the way home (or, from the Prato Alto, back to the Island: its own question). */
export async function leaveMuseum(question = 'Torno a casa?'): Promise<boolean> {
  const { hud, modals } = services();
  const pick = await choose(hud, modals, question, ['Sì, torno grande', 'Resto ancora un po’']);
  return pick === 0;
}

import type * as Phaser from 'phaser';
import { hasSprite, spriteKey, spriteUrl } from '../art/sprites';
import { sfx } from '../audio/sfx';
import { ALL_INSECTS, fieldOf, sizeText, type InsectFamily } from '../content/insects';
import type { FishKind } from '../core/books';
import { addQuizAnswers } from '../core/calendar';
import { buildMixed } from '../core/exam';
import { catchInsect, INSECT_NET, INSECT_QUIZ, insectEscapes, insectLanded, insectsOut, netLeft, useNet, useNetTicket } from '../core/insects';
import { recordAnswers, statsView } from '../core/stats';
import { dayKey } from '../core/time';
import { loadBank } from '../quiz/bank';
import { services } from '../services';
import { choose, think } from '../ui/overlays';
import { runQuiz } from '../ui/quizRunner';
import { unbox } from '../ui/unbox';
import { chase } from './chase';
import { logEvent } from './log';
import { now, store } from './store';
import { DEV_TOOLS } from '../devTools';

/** The drawing of an insect (pose A), or the one of its family until it has its own. */
export function insectImage(id: string, family: InsectFamily): string {
  return spriteUrl('insects', id) || spriteUrl('ui', `insect-${family}`);
}

/** Its textures out on the shore: small (field/), else its museum drawing; pose B when there is one. */
export function fieldTexture(scene: Phaser.Scene, id: string, family: InsectFamily): { a: string; b: string | null } {
  if (!hasSprite('field', id)) return insectTexture(scene, id, family);
  const b = spriteKey('field', `${id}-2`);
  return { a: spriteKey('field', id), b: scene.textures.exists(b) ? b : null };
}

/**
 * The halo it has out on the shore, so she tells it from the butterflies that are only scenery:
 * a soft warm light for the common ones, the colour of its rarity for the others.
 */
export const FIELD_HALO: Readonly<Record<FishKind, { color: number; alpha: number } | null>> = {
  comune: { color: 0xfff1c8, alpha: 0.32 },
  noncomune: { color: 0x9be38a, alpha: 0.35 },
  raro: { color: 0x6ad0ff, alpha: 0.45 },
  leggendario: { color: 0xffd75e, alpha: 0.55 },
};

/** Its textures in the room: pose A, and pose B when there is one. */
export function insectTexture(scene: Phaser.Scene, id: string, family: InsectFamily): { a: string; b: string | null } {
  if (!hasSprite('insects', id)) return { a: spriteKey('ui', `insect-${family}`), b: null };
  const b = spriteKey('insects', `${id}-2`);
  return { a: spriteKey('insects', id), b: scene.textures.exists(b) ? b : null };
}

const AURA: Record<FishKind, string | undefined> = { comune: undefined, noncomune: 'rara', raro: 'epica', leggendario: 'leggendaria' };

const netNote = () => {
  const n = netLeft(store.state, now());
  return n > 0 ? `Colpi di retino per oggi: ${n}.` : 'Il retino ha finito i colpi di oggi.';
};

/** It got away: it flies to another shore and stays out (the stroke is spent). */
async function escapes(id: string, name: string, why: string): Promise<void> {
  const next = insectEscapes(store.state, id, Math.random);
  if (next) store.set(next);
  logEvent('insect', `escaped ${id} ${why}`);
  sfx.cancel();
  const where = fieldOf(id) === 'prato' ? 'più in là, tra i fili d’erba' : "su un'altra riva";
  await think(services().hud, services().modals, [`${name} è volato via, ${where}.`, netNote()]);
}

/**
 * A on an insect out on the shore (rules of 4/12; the Minuscoli of the Prato Alto the same, 8/12): a stroke of the net, the chase "Segui il
 * volo" on the background of its shore, then the quizzes of its rarity (INSECT_QUIZ), which count
 * for the day like the fish ones. Leaving with B before the first circle costs nothing; leaving
 * later, losing the chase or the quizzes, it flies to another shore and the stroke is spent.
 */
export async function huntInsect(id: string): Promise<void> {
  const { hud, modals } = services();
  const sp = ALL_INSECTS.find((i) => i.id === id);
  const field = fieldOf(id);
  const here = insectsOut(store.state, field).find((o) => o.id === id);
  if (!sp || !here) return;
  if (netLeft(store.state, now()) <= 0) {
    // out of strokes: a net ticket (from the weekend merchant), if she has one, brings 12 more
    if (store.state.netTickets > 0) {
      const pick = await choose(hud, modals, `Hai un biglietto del retino: lo usi? Ti dà ${INSECT_NET} colpi.`, ['Sì, lo uso', 'No, torno domani']);
      const next = pick === 0 ? useNetTicket(store.state, now()) : null;
      if (!next) return;
      store.set(next);
      logEvent('insect', 'ticket');
      sfx.purchase();
    } else {
      await think(hud, modals, ['Per oggi il retino è stanco.', `Torna domani: ci sono ${INSECT_NET} colpi al giorno.`]);
      return;
    }
  }
  logEvent('insect', `chase ${id}`);
  const r = await chase({ insect: sp, shore: here.shore, field, seed: Math.floor(Math.random() * 1e9) });
  if (r.outcome === null && r.taken + r.missed === 0) {
    logEvent('insect', `left ${id}`);
    return;
  }
  const spent = useNet(store.state, now());
  if (spent) store.set(spent);
  if (r.outcome !== 'preso') return escapes(id, sp.name, r.outcome ?? 'left');
  // in the net: now the quizzes keep it
  const { quizzes: need, mistakes: allowed } = INSECT_QUIZ[sp.kind];
  await think(hud, modals, [`${sp.name} è nel retino!`, `Per tenerlo: ${need} risposte giuste (puoi sbagliarne ${allowed}).`]);
  const bank = await loadBank().catch(() => null);
  if (!bank) {
    await think(hud, modals, ['Le domande non si caricano…', 'La prima volta serve internet: poi funziona anche offline.']);
    return escapes(id, sp.name, 'noquiz');
  }
  const dev = DEV_TOOLS ? new URLSearchParams(window.location.search) : null;
  const review = statsView(store.state, now(), bank.chapters).review.map((t) => t.chapter);
  const questions = buildMixed(bank, review, Math.random, need, Math.ceil(need / 2));
  let got = false;
  const grade = await runQuiz(hud, modals, {
    mode: 'practice',
    title: 'Retino',
    subtitle: `${sp.name}: ${need} risposte giuste per tenerlo.`,
    questions,
    onFinish: (g) => {
      // the answers count like any other quiz of the day, kept or not
      store.set(addQuizAnswers(recordAnswers(store.state, g.byChapter, now()), questions.length));
      got = insectLanded(sp.kind, questions.map((_, i) => i >= g.errors)) || Boolean(dev?.has('preso'));
      return got ? 'Preso!' : 'È volato via…';
    },
  });
  if (!grade || !got) return escapes(id, sp.name, 'quiz');
  await catchHere(id);
}

/**
 * She caught the insect in front of her (the chase and its quizzes won): the card with its size,
 * a pinch of magic dust, and its line the first time. Another one flies in on a free shore.
 */
export async function catchHere(id: string): Promise<void> {
  const sp = ALL_INSECTS.find((i) => i.id === id);
  const r = catchInsect(store.state, id, Math.random, dayKey(now()));
  if (!sp || !r) return;
  store.set(r.state);
  logEvent('insect', `${id}${r.first ? ' new' : ''}`);
  sfx.purchase();
  const { hud, modals } = services();
  await unbox(hud, modals, {
    name: r.first ? `Nuovo! ${sp.name}` : `${sp.name}!`,
    image: insectImage(sp.id, sp.family),
    note: `${sizeText(r.size, sp.unit)}${r.record && !r.first ? ' · il tuo record!' : ''} · ✨ un pizzico di polvere magica (ne hai ${r.state.magic.dust}) · ancora ${netLeft(store.state, now())} colpi di retino oggi`,
    aura: AURA[sp.kind],
    nobox: true,
  });
  const tired = netLeft(store.state, now()) <= 0 ? [netNote()] : [];
  if (r.first || tired.length) await think(hud, modals, [...(r.first ? [sp.note, 'L’ho segnato nel Bestiario.'] : []), ...tired]);
}

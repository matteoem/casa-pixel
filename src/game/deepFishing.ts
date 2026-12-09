import { sfx } from '../audio/sfx';
import { DEEP_SPECIES } from '../content/fish';
import { drawCatch, drawSpecies } from '../core/bestiary';
import { FISH, type FishKind } from '../core/books';
import { DEEP_CASTS_PER_DAY, afterFight, deepCast, deepCastsLeft, extraHeart } from '../core/deep';
import { services } from '../services';
import { think } from '../ui/overlays';
import { reelIn } from './fishing';
import { logEvent } from './log';
import { now, store } from './store';
import { lineFight } from './lineFight';
import { DEV_TOOLS } from '../devTools';

const ABOUT: Record<FishKind, string> = { comune: 'Qualcosa', noncomune: 'Qualcosa di non comune', raro: 'Qualcosa di raro ✦', leggendario: 'Qualcosa di leggendario ✦✦✦' };

/**
 * A by a fishing spot of the Deep Waters, from the trawler: a deep cast (6 a real day, apart from
 * the lake's), the fish drawn among the deep ones only (core/bestiary.ts), "Giro di lenza" to tire
 * it out (core/lineLoop.ts), then its quizzes as at the lake. A fish that escapes spends the cast.
 * The first deep cast is the tutorial (decided 9/12): a rare fish, explained as it fights, that
 * cannot escape; seen once landed (let go, the next cast teaches again).
 * Dev: ?pesce=<rarità> the rarity that bites, ?specie=<id> that deep fish, ?preso always kept.
 */
export async function goDeepFishing(): Promise<void> {
  const { hud, modals } = services();
  if (deepCastsLeft(store.state, now()) <= 0) {
    await think(hud, modals, ['Per oggi gli abissi riposano.', `Domani altri ${DEEP_CASTS_PER_DAY} lanci profondi. I lanci del lago restano a parte.`]);
    return;
  }
  const dev = DEV_TOOLS ? new URLSearchParams(window.location.search) : null;
  const forced = dev?.get('pesce') as FishKind | null | undefined;
  const species0 = DEEP_SPECIES.find((x) => x.id === dev?.get('specie'));
  const tutorial = !store.state.tipsSeen.includes('lenza');
  const drawn = drawCatch(store.state, Math.random, 'abissi');
  const kind = species0?.kind ?? (forced && forced in FISH ? forced : tutorial ? 'raro' : drawn.kind);
  const species = species0?.id ?? (kind === drawn.kind ? drawn.species : drawSpecies(kind, Math.random, 'abissi'));
  const next = deepCast(drawn.state, now());
  if (!next) return;
  store.set(next);
  logEvent('deep', `cast ${kind}`);
  sfx.whoosh();
  const r = await lineFight({ kind, seed: Math.floor(Math.random() * 100000), extraHeart: extraHeart(store.state), tutorial });
  store.set(afterFight(store.state, r.outcome));
  if (tutorial && r.outcome === 'landed') store.set({ ...store.state, tipsSeen: [...store.state.tipsSeen, 'lenza'] });
  if (r.outcome !== 'landed') {
    logEvent('deep', r.outcome === 'escaped' ? `escaped ${kind}` : `let go ${kind}`);
    await think(hud, modals, r.outcome === 'escaped' ? ['Mi ha spezzato la lenza troppe volte: è scappato.', 'La prossima volta lo guardo meglio.'] : ['L’ho lasciato andare.']);
    return;
  }
  logEvent('deep', `landed ${kind}`);
  await think(hud, modals, [`${ABOUT[kind]} è sotto la barca!`, `Per tirarlo su: ${FISH[kind].quizzes} risposte giuste${FISH[kind].mistakes ? ` (puoi sbagliarne ${FISH[kind].mistakes})` : ''}.`]);
  await reelIn(kind, species, { title: 'Acque Profonde', log: 'deep', preso: Boolean(dev?.has('preso')), stage: null });
}

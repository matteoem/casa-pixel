import { music } from '../audio/music';
import { content, line } from '../content/bundle';
import { tutorialGift } from '../core/economy';
import { services } from '../services';
import { runIntro, type IntroStep } from '../ui/intro';
import { h } from '../ui/modal';
import { think } from '../ui/overlays';
import { markTipSeen, QUIZ_GOAL, schedeToday } from '../core/state';
import { logEvent } from './log';
import { RECIPE_BOOK } from '../content/cookbook';
import { addToPantry, missingFor } from '../core/pantry';
import { DELIVERY_NAME, QUIZ_PER_ORDER } from './delivery';
import { waitFor } from './signals';
import { now, store } from './store';
import { peekQuests } from '../ui/questHud';

/**
 * First launch: the intro screen (his script, from the encrypted bundle), then the in-game
 * tutorial, where each step waits for her to actually do the thing. Both can be replayed from
 * the settings. Without the personal content the intro is skipped and the tutorial speaks
 * generically.
 */
/** Runs the intro if it has not been seen. Resolves when the house can be played. */
export async function introIfNeeded(): Promise<void> {
  if (store.state.introDone) return;
  const script = (content() as { intro?: readonly IntroStep[] }).intro;
  if (script && script.length > 0) {
    void music.playTemp('littleroot');
    const app = document.getElementById('app') as HTMLElement;
    const result = await runIntro(app, services().modals, script, content().portraits?.['lui-normale']);
    store.set({ ...store.state, introDone: true, playerName: result.name ?? store.state.playerName });
  } else {
    store.set({ ...store.state, introDone: true });
  }
}

function goal(text: string): () => void {
  const el = h('div', 'tutorial-goal', text);
  services().hud.append(el);
  return () => el.remove();
}

function pulse(selector: string): () => void {
  const el = document.querySelector(selector);
  el?.classList.add('pulse');
  return () => el?.classList.remove('pulse');
}

/** Points at something that may not be on screen yet (an app on the phone, a box): a class on the body. */
function guide(name: string): () => void {
  document.body.classList.add(`guide-${name}`);
  return () => document.body.classList.remove(`guide-${name}`);
}

/**
 * December: the first time she comes in, he tells her Christmas has arrived and walks her to
 * the advent calendar (the phone, the app, the first box: the tree). Once; his lines are the
 * `natale.*` keys of the sealed content.
 */
export async function christmasWelcomeIfDue(): Promise<void> {
  const d = now();
  const season = d.getMonth() === 11 || (d.getMonth() === 0 && d.getDate() <= 6);
  if (!season || !store.state.tutorialDone || store.state.tipsSeen.includes('natale')) return;
  const { hud, modals } = services();
  const portrait = content().portraits?.['lui-normale'];
  const nome = store.state.playerName ?? 'amore';
  const L = (key: string, fallback: string[]) => line(`natale.${key}`, fallback, { nome });
  const say = (lines: string[]) => think(hud, modals, lines, portrait);
  logEvent('welcome', 'natale');

  await say(L('arrivo', ['È arrivato dicembre!', 'In casa c\'è aria di Natale… e ho preparato una cosa per te.']));
  let off = pulse('.btn-phone');
  let done = goal('Apri il telefono (in alto a destra, o Invio)');
  await say(L('telefono', ['Apri il telefono: c\'è un\'app nuova.']));
  await waitFor('phoneOpened');
  done();
  off();
  off = guide('avvento');
  await waitFor('adventOpened');
  off();
  await say(
    L('avvento', [
      "È il calendario dell'Avvento!",
      `Ogni giorno, con i ${QUIZ_GOAL} quiz, si apre un pacchetto con una decorazione per la casa.`,
      'E se completi tutta la giornata, quiz e scheda, si accende anche una stellina.',
    ]),
  );
  if (!store.state.tree.given) {
    off = guide('albero');
    await say(L('albero', ['La prima stellina è già accesa: tocca la casella 1.']));
    await waitFor('treeClaimed');
    off();
  }
  store.set(markTipSeen(store.state, 'natale').state);
  await say(L('fine', ['Buon Natale, {nome} ❤️']));
}

/** The in-game tutorial. Never blocks movement: she plays while it guides. */
export async function runTutorial(): Promise<void> {
  const { hud, modals } = services();
  const portrait = content().portraits?.['lui-normale'];
  const nome = store.state.playerName ?? 'amore';
  const L = (key: string, fallback: string[]) => line(`tutorial.${key}`, fallback, { nome });
  const say = (lines: string[]) => think(hud, modals, lines, portrait);

  await say(L('benvenuta', ['Benvenuta a casa!', 'Ti spiego al volo come funziona.']));

  let done = goal('Muoviti con le frecce, o con la croce a sinistra');
  await waitFor('moved', 3);
  done();

  await say(L('esamina', ['Quando sopra di te compare una "!", puoi guardare o usare quella cosa.', 'Premi A (o Z sulla tastiera).']));
  done = goal('Trova una "!" e premi A');
  await waitFor('interacted');
  done();

  peekQuests(60000);
  let off = pulse('.badge-today');
  await say(L('quest', ['In alto a sinistra ci sono le cose da fare oggi.', 'In casa, una stellina ti indica dove farle.']));
  off();
  peekQuests(0);

  off = pulse('.btn-phone');
  await say(L('telefono', ['In alto a destra c\'è il telefono: è il tuo menu.', 'Messaggi, foto, negozio, musica… aprilo!']));
  done = goal('Apri il telefono (in alto a destra, o Invio)');
  await waitFor('phoneOpened');
  done();
  off();
  done = goal('Curiosa quanto vuoi, poi chiudilo');
  await waitFor('phoneClosed');
  done();

  // she may have found the armchair on her own already: then don't ask for a second scheda
  if (schedeToday(store.state, now()) === 0) {
    await say(
      L('scheda', [
        'Adesso la cosa più importante: la scheda della patente.',
        'La fai sulla tua solita app; poi vieni qui, ti siedi sulla poltrona in salone e la registri.',
        'Segui la stellina!',
      ]),
    );
    done = goal('Registra la tua prima scheda sulla poltrona del salone');
    await waitFor('scheda');
    done();
  }

  const s = store.state;
  const gift = tutorialGift(s.xp);
  store.set({ ...s, xp: s.xp + gift.xp, coins: s.coins + gift.coins });
  await say(L('fine', ['Bravissima!', 'E questo è il mio primo regalo: sali subito di livello.', 'Nella Galleria, sul telefono, c\'è una sorpresa.']));

  // cooking demo: the fridge has what one recipe needs
  const demo = RECIPE_BOOK.find((r) => r.id === 'peanut-noodles');
  if (demo && missingFor(demo, store.state.pantry).length) {
    store.set({ ...store.state, pantry: addToPantry(store.state.pantry, missingFor(demo, store.state.pantry)) });
  }
  await say(L('cucina', ['E adesso si mangia!', 'Nel frigo c\'è quello che serve per i peanut butter noodles: vai ai fornelli, in cucina.']));
  done = goal('Cucina qualcosa ai fornelli, in cucina');
  await waitFor('cooked');
  done();

  // out of groceries: Patentino Delivery to the rescue
  await say(
    L('spesa', [
      'Buonissimi… ma adesso il frigo piange.',
      'Andrei a fare la spesa, ma sono distrutta.',
      `Per fortuna c'è ${DELIVERY_NAME}: la spesa a casa, e si paga con i quiz della patente!`,
    ]),
  );
  off = pulse('.btn-phone');
  done = goal(`Apri ${DELIVERY_NAME} sul telefono`);
  await waitFor('deliveryOpened');
  done();
  off();
  done = goal(`Ordina la spesa per una ricetta: paghi con ${QUIZ_PER_ORDER} quiz`);
  await waitFor('delivered');
  done();

  store.set({ ...store.state, tutorialDone: true });
  await say(
    L('chiusura', [
      'Fatto! La spesa è nel frigo, in corridoio.',
      'Da adesso funziona così: quiz, spesa, si cucina.',
      'E le schede vere sull\'app restano la cosa più importante: ogni scheda registrata sulla poltrona ti porta anche una spesa in regalo.',
      'Il resto lo scopri piano piano. Buona serata, {nome}.',
    ]),
  );
}

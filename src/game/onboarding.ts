import { music } from '../audio/music';
import { sfx } from '../audio/sfx';
import { content, line } from '../content/bundle';
import { tutorialGift } from '../core/economy';
import { services } from '../services';
import { runIntro, type IntroStep } from '../ui/intro';
import { h } from '../ui/modal';
import { think } from '../ui/overlays';
import { schedeToday } from '../core/state';
import { waitFor } from './signals';
import { now, store } from './store';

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

  let off = pulse('.quests');
  await say(L('quest', ['In alto a sinistra ci sono le cose da fare oggi.', 'In casa, una stellina ti indica dove farle.']));
  off();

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
  store.set({ ...s, xp: s.xp + gift.xp, coins: s.coins + gift.coins, tutorialDone: true });
  sfx.levelUp();
  await say(L('fine', ['Bravissima!', 'E questo è il mio primo regalo: sali subito di livello.', 'Apri la Galleria sul telefono: c\'è una sorpresa.']));
  // what else there is: each one explains itself the first time she uses it
  await say(
    L('novita', [
      'Ultime due cose, poi ti lascio in pace.',
      'Ai fornelli in cucina si cucina davvero: ricette, stelle e un Ricettario che si riempie piano piano.',
      'E sulla poltrona, oltre a registrare le schede dell\'app, puoi farne una di allenamento con le domande vere del Ministero. Sul telefono trovi anche Allenamento e Statistiche.',
    ]),
  );
}

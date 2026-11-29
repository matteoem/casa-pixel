import { content, line } from '../content/bundle';
import { markTipSeen } from '../core/state';
import { services } from '../services';
import { think } from '../ui/overlays';
import { store } from './store';

/**
 * Contextual tutorial: the first time she uses something new (cooking, the in-game scheda,
 * practice), a short explanation with his portrait, then never again. The texts can be made
 * personal in the bundle as lines 'tip.<key>'.
 */
export async function tipOnce(key: string, fallback: readonly string[]): Promise<void> {
  const r = markTipSeen(store.state, key);
  if (!r.first) return;
  store.set(r.state);
  const { hud, modals } = services();
  await think(hud, modals, line(`tip.${key}`, fallback, { nome: store.state.playerName ?? 'amore' }), content().portraits?.['lui-normale']);
}

export const TIPS = {
  cucina: [
    'Prima volta ai fornelli? Ti spiego al volo.',
    'Ogni ricetta è fatta di piccoli passaggi: prendere gli ingredienti, tagliare, mescolare, versare, cuocere.',
    'Col dito: tocca gli ingredienti, striscia sulle linee per tagliare, disegna cerchi per mescolare, tieni premuto per versare, tocca per tenere su il fuoco. Oppure croce e A.',
    'Ogni passaggio vale da 1 a 3 stelle. Il piatto viene sempre: più stelle fai, più sale il livello di cucina e nel Ricettario si sbloccano ricette nuove.',
  ],
  'scheda-gioco': [
    'Questa è una scheda come quella dell\'esame: 30 domande vero/falso, 20 minuti, al massimo 3 errori.',
    '▲ è Vero, ▼ è Falso (o i bottoni). Puoi tornare indietro e cambiare risposta fino alla consegna, e alla fine vedi gli errori con la risposta giusta.',
    'Però ricordati: le schede che contano sono quelle sull\'app ufficiale. Questa è un allenamento in più.',
  ],
  allenamento: [
    'Allenamento: 10 domande su un solo argomento, e dopo ogni risposta vedi subito se è giusta.',
    'Gli argomenti dove sbagli di più finiscono nelle Statistiche, con un tasto per allenarti proprio lì.',
  ],
} as const;

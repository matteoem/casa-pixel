/**
 * The lines inside the colony (decided 9-10/12, reference/docs/lago-ricette.md "La colonia
 * completa"). ALL DRAFTS by Claude, to be read line by line with the developer. The ants talk like
 * the ones of the museum's entrance; her own thoughts in brackets-free first person.
 */

/** Her thoughts at the colony's door in the Prato Alto, the first time it is open. */
export const DOOR_FIRST: readonly string[] = ['La porta è di nuovo in piedi. Dentro si sente un via vai di zampette.', 'Entro piano: sono ospite.'];


/** The people of the rooms. */
export const GUARD_LINES: readonly string[] = ['Alt! Chi va là?', '…Ah, sei la visitatrice. Passa pure.', 'Quando la colonia crollò mi nascosi sotto un sasso, nel Prato. Appena ho visto la porta di nuovo in piedi, sono tornata.', 'Sto di guardia da allora. È il lavoro più bello della colonia.'];
export const GARDENER_LINES: readonly string[] = ['I funghi crescono al buio e col silenzio. Come le buone idee.', 'Questo l’abbiamo seminato il giorno che hai ricostruito il giardino. Guarda com’è già alto.'];
export const NURSE_LINES: readonly string[] = ['Sssh. Dormono.', 'Ogni sera racconto loro una storia. Stasera tocca alla visitatrice che ricostruì la nursery.'];

/** The queen, back on her throne (stage 5). */
export const QUEEN_LINES = {
  first: [
    'Tu sei la visitatrice.',
    'La Decana mi ha raccontato tutto: la porta, il magazzino, i funghi, le larve. E questa sala.',
    'Una regina senza colonia è solo una formica con la corona. Grazie a te sono di nuovo una regina.',
    // the contest, said the first time (decided 11/12: nobody explained it)
    'Ho una sala per gli ospiti, ma è vuota. Arredala coi mobili che costruisci con la Decana.',
    'Ogni volta che la sala mi sembra più bella, ti do un premio. Ci sono quattro premi: ognuno te lo do una volta sola.',
    'Vieni a chiedermi com’è: la guardo una volta al giorno.',
  ],
  menu: 'La regina ti guarda dall’alto del trono.',
  options: { judge: 'Com’è la sala degli ospiti?', rules: 'Com’è la gara?', shop: 'La bottega della regina', bye: 'Niente, grazie' },
  // the panel of the contest (ui/contestPanel.ts): the tiers, their prizes, what counts
  rulesTitle: 'La gara della sala degli ospiti',
  prizes: ['50 monetine', 'Un mobile della bottega in regalo', '150 monetine', 'Il trono in miniatura e un trofeo'],
  rules: [
    'Contano solo i 9 mobili che costruisci con la Decana.',
    'Un tema completo (i 3 dei Funghi, dei Fiori o della Rugiada) vale di più.',
    'Le altre cose nella sala la rovinano.',
    'Ogni premio arriva una volta sola; la regina guarda la sala una volta al giorno.',
  ],
  rulesDone: 'Gara completata!',
  // the top tier: the contest is over, said once
  contestDone: ['La gara è finita: la tua sala è la più bella della colonia.', 'Non ho più niente da giudicare. Torna a trovarmi quando vuoi.'],
  // the judgement, once a real day
  judgedToday: ['Ho già guardato la sala oggi. Una regina non cambia idea due volte al giorno.'],
  // the question before the judgement: she judges once a day, an A too many must not spend it (No first)
  judgeAsk: 'Chiedere alla regina di giudicare la sala? Lo fa una volta sola al giorno.',
  judgeAskChoice: ['No, non ancora', 'Sì, è pronta'],
  empty: ['La sala degli ospiti è vuota. Gli ospiti dormono in piedi, qui?', 'La Decana ti può aiutare a costruire qualcosa: ha mani d’oro, sei zampe d’oro.'],
  tier: ['Carina. Un ospite ci starebbe volentieri un pomeriggio.', 'Elegante! Un ospite ci starebbe una settimana.', 'Regale. Persino io ci dormirei.', 'Degna di una regina. Non ho altro da dire: siediti, ti prego.'],
  below: ['Mmh. Ancora un po’ spoglia, o un po’ troppo piena di cose che non c’entrano.'],
  newTier: 'Questo merita un premio.',
  freePick: 'Scegli un mobile della mia bottega: te lo regalo.',
  throne: 'Il mio trono, in miniatura. Le artigiane l’hanno fatto per te.',
  // the shop
  shopTitle: 'La bottega della regina · 2 mobili a settimana',
  shopEmpty: ['Le artigiane stanno lavorando. Torna la settimana prossima.'],
  shopLack: 'Ti manca qualcosa:',
  shopSign: 'La regina',
  shopFreeShelf: 'Scegline uno: è un regalo',
  shopOnce: 'Solo una volta',
  portalNote: 'Da pavimento · 2 caselle · solo in casa: ti porta all’Isola, 1 pizzico a viaggio',
  portalAsk: 'Comprare il Portale per la colonia?',
  shopFreeNote: 'Un regalo della regina.',
  shopForHome: 'per la tua casa: nella sala degli ospiti non conta',
  shopAsk: (name: string, free: boolean) => (free ? `Prendere ${name}?` : `Comprare ${name}?`),
  shopAskChoice: ['Sì', 'No'],
  shopThanks: ['Le artigiane saranno felici di saperlo a casa tua.'],
  // the Drop: once it is on its altar, her gift
  gift: ['La Furia Scarlatta, chiusa e vegliata. Finché la guardiamo tutte, non farà del male a nessuno.', 'Prendi questo. È il dono della regina.', 'Un giorno capirai a cosa serve.'],
  giftName: 'Il dono della regina',
} as const;

/** The jar ant: in the museum at stage 5 she asks her to take it away; in the queen's hall, the custodian. */
export const JAR_LINES = {
  ask: ['Visitatrice… ho saputo. La colonia di origine è di nuovo in piedi, e c’è di nuovo una regina.', 'Questo barattolo non può restare in un museo, fra i visitatori. Ha bisogno di tante formiche che lo tengano d’occhio.', 'Lo porteresti tu, laggiù? Io ti vengo dietro.'],
  askChoice: ['Sì, lo porto io', 'Non adesso'],
  given: ['Tienilo dritto. E non aprirlo. Per nessun motivo.'],
  // in the queen's hall, while she still carries it
  place: ['Eccoci. Mettilo qui, davanti al trono: dove tutte lo vedono.'],
  placed: ['Le formiche si inchinano al barattolo, una dopo l’altra.', '(Una divinità. Per un po’ di gel rosso.)'],
  custodian: ['Io resto qui, accanto alla Goccia. Giorno e notte.', 'Le larve la chiamano già «la Furia». La venerano perché resti chiusa. Mi sembra giusto.'],
} as const;

/** The Decana in the storeroom (stage 2 on). */
export const STORE_LINES = {
  menu: 'La Decana ti aspetta tra gli scaffali.',
  options: { build: 'Ricostruire', barter: 'Baratto', craft: 'Costruisci un mobile', bye: 'Niente, grazie' },
  barterHow: 'Cosa dai?',
  barterPay: (mats: number, dust: number) => [`${mats} materiali qualsiasi`, `${dust} pizzichi di polvere magica`],
  barterPick: (k: number, of: number) => `Quale materiale dai? (${k} di ${of})`,
  barterWant: 'Cosa vuoi in cambio?',
  barterDone: ['Affare fatto. La polvere, qui, vale più delle monetine.'],
  barterNone: ['Non hai abbastanza da scambiare. Torna quando hai qualcosa in più nello Zaino.'],
  craftAllDone: ['Abbiamo costruito tutto quello che sapevo costruire. La sala è tua da sistemare.'],
  craftDone: ['Fatto! È nello Zaino: sistemalo nella sala degli ospiti con Arreda.'],
  craftLack: 'Ti manca qualcosa:',
  craftSign: 'La Decana',
  craftBuilt: 'Già costruito.',
  craftCounts: 'conta per la gara della regina',
  craftAgain: ['Questo l’abbiamo già costruito.'],
  craftAsk: (name: string) => `Costruiamo: ${name}?`,
  craftAskChoice: ['Sì, costruiamolo', 'No'],
  themes: { funghi: 'Funghi', fiori: 'Fiori', rugiada: 'Rugiada' },
} as const;

/** Where a piece goes, said on the counter under its name (from its template in core/home.ts). */
export function whereText(t: { readonly layer?: string; readonly w?: number; readonly againstWall?: boolean; readonly surface?: unknown }): string {
  const wide = (t.w ?? 1) > 1 ? ` · ${t.w} caselle` : '';
  if (t.layer === 'wall') return `Da appendere al muro${wide}`;
  if (t.layer === 'floor') return `Tappeto: ci si cammina sopra${wide}`;
  if (t.layer === 'surface') return 'Da appoggiare su un mobile';
  const top = t.surface ? ' · ci puoi appoggiare sopra' : '';
  return `${t.againstWall ? 'Contro il muro' : 'Da pavimento'}${wide}${top}`;
}

/** The portal: through it, and the twin raised on the Island the first time. */
export const PORTAL_LINES = {
  noDust: ['Il portale è spento. Ci vuole un pizzico di polvere magica per accenderlo.'],
  ask: 'Accendere il portale? (1 pizzico di polvere magica)',
  askChoice: ['Sì', 'No'],
  twin: ['Dall’altra parte c’è… l’Isola! E accanto a me è spuntato un portale uguale.'],
} as const;

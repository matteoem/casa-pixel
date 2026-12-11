/**
 * The words of the Island and of the Prato Alto (decided 8/12, reference/docs/lago-ricette.md
 * "Passo 3"). ALL DRAFTS by Claude, to be read through line by line with the developer.
 *
 * The Decana, the oldest ant of the old colony, tells the story in pieces, one per stage rebuilt:
 * the Island is the ants' land of origin; the Great Expedition left from here for "the house of
 * the giants" and never came back; at the last stage she brings news (the sisters are alive under
 * the house, and they made a museum). The irony stays: no ant knows that the giant of the red
 * drops is her (content/antLore.ts), and it is never said.
 */
import type { Material } from '../core/colony';

/** what each stage rebuilds (stage 1-5, in order) */
export const COLONY_STAGE_NAMES = ['la porta', 'il magazzino', 'il giardino di funghi', 'la nursery', 'la sala della regina'] as const;

/** a material counted: "1 seme", "3 semi" */
export const MATERIAL_WORDS: Readonly<Record<Material, readonly [string, string]>> = {
  seed: ['seme', 'semi'],
  dew: ['goccia di rugiada', 'gocce di rugiada'],
  petal: ['petalo', 'petali'],
  crumb: ['briciola', 'briciole'],
  twig: ['rametto', 'rametti'],
  resin: ['goccia di resina', 'gocce di resina'],
};

/** The Decana's story: [0] the first time, then one piece after each stage built (1-5). */
export const ELDER_STORY: readonly (readonly string[])[] = [
  [
    'Oh! Una visitatrice. Non ne vedevo da… da sempre, credo.',
    'Sono la Decana: la più vecchia della colonia. Ho quasi due mesi, sai? Una vita.',
    'Questa era la colonia più grande del mondo. Tutte le formiche vengono da qui, dall’Isola.',
    'Tanto tempo fa partì la Grande Spedizione: le più coraggiose attraversarono l’acqua scura, verso la casa dei giganti, in cerca di cibo per tutte.',
    'Non sono mai tornate. E senza di loro la colonia è andata in rovina, un pezzetto alla volta.',
    'Le altre se ne sono andate una dopo l’altra, sparse per il Prato. Sono rimasta solo io.',
    'Io aspetto ancora loro notizie. Nel frattempo… mi aiuteresti a rimetterla in piedi?',
  ],
  [
    'Una porta! Con la maniglia e tutto. Non sbatte nemmeno.',
    'Ai miei tempi la sorvegliavano in dieci. E guarda chi è tornata: una guardia! Viveva sotto un sasso, nel Prato.',
    'Quando una casa si rimette in piedi, chi si era perso ritrova la strada. Le altre torneranno, stanza dopo stanza.',
    'Le esploratrici della Spedizione uscirono proprio da qui, agitando le antenne tutte insieme.',
  ],
  [
    'Il magazzino! Pieno di… beh, vuoto. Ma è un vuoto in ordine.',
    'La Spedizione partì per questo: l’Isola dava sempre meno, e si diceva che nella casa dei giganti ci fosse cibo per mille inverni.',
    'Briciole grandi come sassi. Zucchero a montagne. Così raccontavano.',
  ],
  [
    'Il giardino di funghi! Finalmente si mangia qualcosa che non sia la mia scorta segreta di semi.',
    'Ed è tornata una giardiniera: dice che l’odore dei funghi l’ha chiamata fin dall’altra parte del Prato.',
    'A volte vado sulla riva a guardare l’acqua scura. Dietro la nebbia, dicono, c’è la casa dei giganti.',
    'Mi chiedo che cosa abbiano trovato, lassù.',
    'Se c’è qualche gigante, spero almeno che sia gentile.',
  ],
  [
    'La nursery! Le larve dormiranno al caldo, sui petali.',
    'È tornata anche una balia, con tre larve trovate in una foglia. Le aveva cresciute da sola, nel Prato.',
    'Quando ero larva io, la balia mi cantava la canzone della Spedizione: «Andiamo, andiamo, oltre l’acqua scura…». Il resto non me lo ricordo.',
    'Prima di partire, la capo-spedizione promise: «Torneremo con notizie, e con una briciola per ognuna».',
    'Le briciole non le pretendo. Le notizie sì.',
  ],
  [
    'La sala della regina… È come me la ricordavo. Anzi, più bella.',
    'E la regina è tornata. Aspettava sotto la radice grande: diceva che sarebbe rientrata solo in una sala degna di lei.',
  ],
];

/** At the last stage she brings the news: her words (no face) and the Decana's answer. */
export const ELDER_NEWS: { readonly her: readonly string[]; readonly elder: readonly string[]; readonly after: readonly string[] } = {
  her: [
    'Decana… devo dirle una cosa.',
    'Credo di aver conosciuto le formiche della Grande Spedizione. Cioè: le loro pronipoti.',
    'Vivono sotto la casa dei giganti. Stanno bene.',
    'E hanno costruito un museo: c’è una guida, una col pennello, una col taccuino, una con un barattolo che non si tocca.',
  ],
  elder: [
    'Vive… Sono vive.',
    'E hanno fatto un museo. Ma certo: quelle della Spedizione erano le più brave a mettere in fila le cose.',
    'Scusa, mi è entrata una briciola nell’occhio. In tutti e due.',
    'Grazie, visitatrice. La colonia è di nuovo una colonia. E le sorelle sono a casa, anche se è un’altra casa.',
  ],
  // her thought afterwards (the irony, said only to herself)
  after: ['(Che cosa sia successo alla Spedizione, lassù, è meglio non raccontarlo.)', '(E nemmeno chi abita in quella casa.)'],
};

/** Talking to the Decana again once the colony is rebuilt. */
export const ELDER_DONE: readonly string[] = [
  'La colonia è di nuovo in piedi. Alle larve racconto della visitatrice che portò le notizie.',
  'Se torni laggiù, saluta le sorelle da parte mia. Di’ loro che la porta è aperta.',
];

/** The Decana when a stage was built today. */
export const ELDER_TOMORROW: readonly string[] = ['Per oggi basta lavori: le muratrici sono stanche. Cioè io.', 'Torna domani, che si continua.'];

/** The Decana asks for the next stage: what it rebuilds and what it needs (the quizzes her way). */
export function elderAsks(stage: number, mats: string, quizzes: number, today: number): string[] {
  const what = COLONY_STAGE_NAMES[stage - 1] ?? '';
  return [
    `Adesso tocca a ${what}. Servono ${mats}.`,
    `E poi, non so perché, ma i mattoni stanno su meglio quando hai studiato: ${quizzes} quiz fatti oggi${today > 0 ? ` (ne hai fatti ${today})` : ''}.`,
  ];
}

/** what each stage built becomes, in the celebration */
export const COLONY_DONE = ['La porta è di nuovo in piedi!', 'Il magazzino è ricostruito!', 'Il giardino di funghi è rinato!', 'La nursery è pronta!', 'La sala della regina è tornata!'] as const;

/** The colony looked at (A on it), by stage (0: the ruin). */
export const COLONY_LOOK: readonly (readonly string[])[] = [
  ['Un formicaio antichissimo, mezzo crollato.', 'Dalle crepe esce un profumo di terra e di semi.'],
  ['Il formicaio ha di nuovo una porta.'],
  ['La porta e il magazzino: la colonia comincia a sembrare una colonia.'],
  ['Il giardino di funghi profuma di bosco dopo la pioggia.'],
  ['Dalla nursery viene un russare minuscolo.'],
  ['La colonia è tutta ricostruita, con la sala della regina in cima.', 'Ci passano formiche indaffarate in ogni direzione.'],
];

export const ISLAND_LINES = {
  /** the first time she lands on the Island */
  arrive: ['L’Isola!', 'Da vicino è più grande di come sembrava nella nebbia.'],
  /**
   * A at the stump, always before anything else. No explanation (8/12, the developer): she has to link the
   * violet light to the kitchen's crack and its portion by herself. BOZZA 8/12.
   */
  stump: ['Un ceppo enorme, più vecchio di qualunque albero del bosco.', 'Alla base, in una fessura, una luce viola, flebile. Va e viene, come un respiro.'],
  /** the first time in the Prato Alto */
  pratoWelcome: ['Sono piccolissima…', 'I fili d’erba sono alti come alberi, e i sassolini sembrano montagne.', 'Laggiù in mezzo c’è qualcosa: sembra un formicaio, mezzo crollato.'],
  /** leaving through the crack of the Prato Alto */
  leave: 'Esco dalla fessura?',
  /** the first material picked */
  firstMaterial: ['Lo metto nello zaino.', 'Qui intorno, ogni giorno, si trova qualcosa di nuovo: alla vecchia colonia potrebbe servire.', 'Chissà se domani il Prato darà le stesse cose.'],
} as const;

/**
 * The Decana, when materials are missing (11/12, draft): what the Prato Alto gives today and what
 * comes up tomorrow (core/colony.ts meadowToday), so a kind not out today is not hunted for.
 */
export function elderMeadow(today: string, tomorrow: string | null): string[] {
  return [`Oggi il Prato dà ${today}. Ogni giorno dà cose diverse: lo sento dall’odore dell’erba.`, ...(tomorrow ? [`${tomorrow[0]!.toUpperCase()}${tomorrow.slice(1)}: domani, vedrai. Le sento già nell’aria.`] : [])];
}

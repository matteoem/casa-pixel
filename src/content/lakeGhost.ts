/**
 * What the ghost of the lake says (the story: reference/docs/lago-fantasma.md, private). He never
 * talks TO her: to the lake, to his book, to himself, like a spirit woken for a moment. One group a
 * meeting, then he fades. The story groups come in this order, each once, as she unlocks them
 * (core/lakeGhost.ts decides when); the mood ones, at random, once she is up to date.
 */

/** the story, in order: id -> its lines */
export const GHOST_STORY: readonly { readonly id: string; readonly lines: readonly string[] }[] = [
  // the hook of his crane (8/12, DRAFT for the developer): first in the queue, so he tells of it at the
  // next meeting once the cabin is on. He remembers, he never says where: the pages "put to dry"
  // are the bucket's own words (FLAVOR.secchioLago)
  { id: 'B2', lines: ['La gru della mia barca aveva un gancio. Di ferro, pesante.', 'Quello che il lago mi restituiva lo tenevo tutto, insieme alle pagine messe ad asciugare.', 'Era quando ancora riuscivo a tenere le cose in mano.'] },
  { id: 'S1', lines: ['…di nuovo quel rumore. Una lenza.', 'Sono anni che nessuno lancia una lenza in quest’acqua.', 'Chiunque tu sia… attenta. Qui i pesci sanno di inchiostro.'] },
  { id: 'S2', lines: ['Quella calligrafia. La riconoscerei ovunque.', 'L’ho scritta io, quella riga. Con la mano che tremava dal freddo, in una cucina dall’altra parte del mondo.', 'Come ha fatto a tornare a galla?'] },
  { id: 'S3', lines: ['Tre pezzi. Una pagina intera.', 'Pensavo che l’acqua se le fosse tenute per sempre.', '…forse non ero io a doverle ripescare.'] },
  { id: 'S4', lines: ['Le spezie si contavano a mani nude, al mercato. Trenta, quaranta.', 'Le scrivevo tutte, anche quelle che non sapevo pronunciare.', 'Il libro, quella sera, era tiepido. Come pane appena sfornato. Non ci ho fatto caso.'] },
  { id: 'S5', lines: ['Mi avevano regalato un cappello enorme, per il sole.', 'L’ho perso. O l’ha preso qualcuno. Qualcuno con le pinne, forse.'] },
  { id: 'S6', lines: ['Ho imparato ad arrotolare il riso da una vecchia signora che non parlava la mia lingua.', 'Mi ha corretto le mani, una sera intera, senza dire una parola.', 'Il libro scottava, quella notte. L’ho messo nella neve per farlo raffreddare. La neve si è sciolta.'] },
  { id: 'S7', lines: ['Una città con i tetti a punta e una schiuma bianca su ogni boccale.', 'Ho scritto l’ultima pagina lì. Poi ho sentito il richiamo.', 'Un lago che non c’era su nessuna mappa. E il libro, più mi avvicinavo, più pesava.'] },
  { id: 'S8', lines: ['Le pagine che il vento ha portato a riva… non sono affondate.', 'Sono diventate foglie. E intorno alle foglie, ali.', 'Basilico, cannella, peperoncino. Ho scritto io quei profumi.'] },
  { id: 'S9', lines: ['La magia qui non aveva forma. Era come acqua senza bicchiere.', 'Poi è arrivato il mio libro. Pieno fino all’orlo.', 'E lei ci è entrata dentro. Tutta.'] },
  { id: 'S10', lines: ['Un libro intero. Sento il suo peso da qui.', 'Io non riesco più a tenerle, le pagine. Mi passano tra le dita come fumo.', 'Chi le sta raccogliendo… ha mani migliori delle mie.'] },
  // the boat (8/12, DRAFT for the developer): once she has looked at it. After the journey and the first
  // book, before the groups of the legendary fish: it opens the story of the night at the middle
  { id: 'B1', lines: ['La mia barca… nessuno la tocca da anni.', 'Il legno ha bevuto tanta di quell’acqua. Credevo fosse finita.', 'Eppure qualcuno ci ha messo le mani. Mani che sanno di cucina.'] },
  { id: 'S11', lines: ['I miei occhiali. Li avevo quella notte, sul naso.', 'Qualcuno laggiù li usa per leggere. Spero che legga le pagine buone.'] },
  { id: 'S12', lines: ['La firma.', 'Era nell’ultima pagina, sotto l’ultima ricetta. L’ho scritta più grande delle altre.', 'Il lago l’ha data al pesce più grande. Ha sempre avuto senso dell’umorismo, quest’acqua.', '…adesso ricordo come mi chiamavo. Quasi.'] },
  { id: 'S13', lines: ['La copertina. Il dorso. Le cuciture che avevo fatto io, col filo da cucina.', 'È diventato più grande di me. Ha imparato a nuotare.', 'Io invece ho imparato solo ad aspettare.'] },
  { id: 'S14', lines: ['Il centro. Remavo verso il centro.', 'L’acqua si è alzata come un respiro. Il libro mi è scivolato via, e un remo con lui.', 'Non so cosa ci sia laggiù. So solo che la ricetta che cercavo è ancora lì.'] },
  // rewritten 8/12 (DRAFT for the developer): the farewell for the lake's books, no promise of the boat
  { id: 'S15', lines: ['Tutti i libri. Di nuovo interi, pagina per pagina.', 'Non pesano più. Sono tornati ricette, come dovevano essere.', '…adesso posso riposare. Quasi.'] },
];

/** the mood lines, once she has heard all she can */
export const GHOST_MOOD: readonly { readonly id: string; readonly lines: readonly string[] }[] = [
  { id: 'A1', lines: ['La lanterna è ancora accesa. Bene.', 'Deve trovare la strada di casa.'] },
  { id: 'A2', lines: ['Quanti anni sono passati? Le stagioni qui non cambiano.', 'I limoni sono sempre maturi.'] },
  { id: 'A3', lines: ['…il brodo. Ricordo l’odore del brodo, la mattina.', 'Non ricordo più il sapore.'] },
  { id: 'A4', lines: ['Qualcuno ha seduto la panchina al posto mio.', 'No. Sono io che sono diventato leggero.'] },
  { id: 'A5', lines: ['Il centro del lago sta respirando, stasera.', 'Lo senti anche tu?'] },
  { id: 'A6', lines: ['Una pagina… no. Era solo una foglia.'] },
  { id: 'A7', lines: ['C’è qualcuno… ha le mani che sanno di cucina.', 'Forse sto sognando di nuovo.'] },
  { id: 'A8', lines: ['Scrivevo con la luce accesa fino a tardi.', 'Anche adesso, laggiù, qualcuno legge con una candela.'] },
];

/** his name in the dialogue: unknown, then (after the signature, S12) almost remembered */
export const GHOST_NAME = { unknown: '???', known: 'Il Cuoco del lago' } as const;

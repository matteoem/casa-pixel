/**
 * The ants' past, told in pieces (drafts, to be read through with the developer). Nobody tells the whole
 * story: each ant at work in the entrance keeps her own piece and says it every time, so she can
 * read it again and put it together herself. The guide only gives the context. The ants never
 * know what the "red liquid" (the ant gel squeezed along the cracks of the house) and "the Traps"
 * (the round baits in the corners) are; she does.
 */

/** The four ants at work in the entrance: the piece of the story each one keeps. */
export const ANT_WORKERS: Record<string, { readonly sprite: string; readonly lines: readonly string[] }> = {
  pennello: {
    sprite: 'gen:antBrush',
    lines: [
      'Scavo, spazzolo, catalogo. Scavo, spazzolo, catalogo.',
      'Studio la Grande Spedizione: le antenate che risalirono le fessure fino alla casa dei giganti, in cerca di cibo.',
      'Negli strati più antichi trovo sempre la stessa cosa: goccioline rosse seccate.',
      'In fila lungo le fessure, a distanza regolare.',
      'Troppo ordinate per essere cadute per caso. Qualcuno le ha messe lì. La domanda è: perché?',
      'Oggi ho trovato una briciola fossile. Antichissima: avrà almeno tre settimane.',
    ],
  },
  taccuino: {
    sprite: 'gen:antNotebook',
    lines: [
      'Scrivo quello che ricordano le anziane, prima che lo dimentichino. Cioè entro domani.',
      'Le cronache dicono che una notte, lungo le fessure, comparvero delle gocce di un liquido rosso mai visto.',
      'Le esploratrici lo assaggiarono: dolcissimo, la cosa più buona di sempre.',
      'Ne portarono giù quanto potevano, per la regina, per le larve, per tutte. Fu una festa.',
      'Pochi giorni dopo cominciò il Grande Sterminio. La colonia si svuotò quasi del tutto.',
      'Da quel punto in poi le cronache si fanno molto corte.',
    ],
  },
  barattolo: {
    sprite: 'gen:antJar',
    lines: [
      'Non toccare il barattolo, per favore.',
      'Dentro c’è l’ultima goccia del liquido rosso, raschiata da una fessura dalle sopravvissute.',
      'Sigillata, catalogata, mai assaggiata.',
      'Ha ancora un profumo buonissimo, anche col tappo. È proprio questo che mi preoccupa.',
      'Le anziane dicono che chi l’ha assaggiato non ha più voluto altro. E poi non ha più voluto niente.',
      'Io lo tengo d’occhio. Giorno e notte. Cioè per tutta la vita, più o meno uguale.',
    ],
  },
  scopa: {
    sprite: 'gen:antBroom',
    lines: [
      'Visitatrice, due consigli, se torni lassù.',
      'Uno: stai lontana dalle scatolette rotonde negli angoli. Profumano di buono, e chi ci entra non torna.',
      'Noi le chiamiamo le Trappole. Con la T maiuscola.',
      'Due: se vedi gocce rosse lungo le fessure, non assaggiarle. Mai. Per quanto profumino.',
      'Non so chi abiti in quella casa enorme. Ma le Trappole e le gocce sono comparse insieme, e non credo sia un caso.',
      'Comunque io pulisco. Qualcuno dovrà pur pulire.',
    ],
  },
};

/** The guide, the first time: where the story is. */
export const GUIDE_FIRST = 'Le mie colleghe qui intorno custodiscono la nostra storia: ognuna ne conosce un pezzo.';

/** The guide, every other time: one of these after the count of the cases. */
export const GUIDE_CONTEXT: readonly (readonly string[])[] = [
  ['Noi formiche viviamo poco.', 'Quello che per voi è il mese scorso, per noi è la notte dei tempi.'],
  ['Siamo le pronipoti delle pronipoti delle sopravvissute al Grande Sterminio.', 'Di quei giorni sappiamo solo quello che si tramanda.'],
  ['Il museo serve a questo: mettere in fila i pezzi e capire che cosa successe davvero ai tempi del Grande Sterminio.', 'Tutto cominciò con un liquido rosso, questo lo sappiamo. Il resto è da scoprire.'],
  ['Chiedi pure alle colleghe: ognuna conosce un pezzo della storia.', 'Nessuna la conosce tutta.'],
];

/** The ant bait at home, once she has been to the museum. */
export const BAIT_AFTER_MUSEUM: readonly string[] = [
  'Un’esca per le formiche, nell’angolo.',
  'Al museo la chiamano «la Trappola». Con la T maiuscola.',
  'E il gel rosso nelle fessure, per loro, è un liquido alieno di una leggenda antichissima.',
  'Meglio non dirgli che qui ci abito io.',
];

/**
 * The weekend merchant (decided 5/12, core/merchant.ts): what he asks, and what he says. Prices in
 * coins, tuned on her real pace (about 80 coins a day played, 450-550 a week): a ticket is a good
 * part of the week; all four in one weekend are about two weeks of play.
 */
export const TICKETS_PER_WEEKEND = 2;

export const MERCHANT_PRICES = {
  /** the first and the second fishing ticket of the weekend (+20 casts) */
  fishTicket: [180, 270],
  /** the first and the second net ticket of the weekend (+12 strokes) */
  netTicket: [150, 220],
  /** a box of the advent left closed (its decoration) */
  adventBox: 100,
  /** the star of a full day missed (an ornament for the tree) */
  adventStar: 60,
  /** the box of the 24th left closed: the whole Christmas recipe book */
  christmasBook: 200,
} as const;

/** His name in the dialogue (a stranger passing through, invented: nobody she knows). */
export const MERCHANT_NAME = 'Il mercante';

/** DRAFT, to be approved: what he says when she talks to him. */
export const MERCHANT_LINES = {
  hello: ['Buongiorno! Passo solo il sabato e la domenica, poi riparto.', 'Guarda pure: ho poca roba, ma buona.'],
  recovered: ['E questi… sono rimasti chiusi nel tuo calendario.', 'Li ho tenuti da parte per te.'],
  bye: ['Alla prossima settimana!'],
  poor: ['Ti mancano un po\' di monetine…', 'Le schede e i quiz ne danno parecchie, sai?'],
} as const;

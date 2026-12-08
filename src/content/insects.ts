import type { FishKind } from '../core/books';

/**
 * The insects of the lake shores: each one themed on an ingredient. Like the fish, the rarity is the
 * only mechanic; the rest is looks, a name, a line and the collection (Bestiario, museum). Ids are
 * for ever (they end up in the save): add, never rename.
 * Sprites: src/assets/sprites/insects/<id>.png (pose A; <id>-2.png pose B); until there is one,
 * the drawing of its family.
 */
/** 'tiny': the Minuscoli of the Prato Alto, on the Island (8/12), never at the lake */
export type InsectFamily = 'butterflies' | 'beetles' | 'bees' | 'hoppers' | 'water' | 'night' | 'tiny';
/** when it can be found: a part of the game day, or always */
export type InsectMoment = 'mattina' | 'pomeriggio' | 'sera' | 'sempre';

export interface Insect {
  readonly id: string;
  readonly name: string;
  readonly family: InsectFamily;
  readonly moment: InsectMoment;
  readonly kind: FishKind;
  /** a funny line, shown when she catches it and in the Bestiario */
  readonly note: string;
  /** what the Bestiario says while it is still a silhouette */
  readonly hint: string;
  /** how big one can be, in cm: [smallest, biggest] */
  readonly size: readonly [number, number];
  /** its size on screen in the museum, in game pixels (a squeezed scale of the real one) */
  readonly px: number;
  /** the unit of `size` (default cm): the Minuscoli are measured in mm */
  readonly unit?: 'mm';
  /** out in its place it hovers and drifts (the lake's: every family but the beetles and the hoppers) */
  readonly flies?: boolean;
}

export const FAMILY_NAME: Readonly<Record<InsectFamily, string>> = {
  butterflies: 'Farfalle e falene',
  beetles: 'Coleotteri',
  bees: 'Api e ronzatori',
  hoppers: 'Cavallette e grilli',
  water: "Libellule e insetti d'acqua",
  night: 'Lucciole e notturni',
  tiny: 'Minuscoli',
};

export const INSECTS: readonly Insect[] = [
  { id: 'basilButterfly', name: "Farfalla Basilico", family: 'butterflies', moment: 'mattina', kind: 'comune', note: "Profuma di pesto. Si posa solo sulle foglie più tenere: le sue preferite sono di carta, sull’albero vicino al lago.", hint: "Dicono che la mattina voli dove c'è profumo di pesto.", size: [4, 7], px: 32 },
  { id: 'lemonBrimstone', name: "Cedronella Limone", family: 'butterflies', moment: 'mattina', kind: 'comune', note: "Gialla come la buccia di un limone. A guardarla viene l'acquolina.", hint: "Gialla e un po' aspra: la mattina gira vicino agli alberi.", size: [5, 7], px: 32 },
  { id: 'bowtieButterfly', name: "Farfallina al Dente", family: 'butterflies', moment: 'mattina', kind: 'comune', note: "Sembra appena scolata. Sempre al dente, mai scotta.", hint: "Ha la forma della pasta che porta il suo nome.", size: [3, 5], px: 28 },
  { id: 'morphoBlueberry', name: "Morpho Mirtillo", family: 'butterflies', moment: 'mattina', kind: 'raro', note: "Blu metallizzato: a seconda di come la guardi cambia colore.", hint: "La mattina, un lampo blu che sembra un mirtillo al sole.", size: [12, 15], px: 36 },
  { id: 'strawberryVanessa', name: "Vanessa Fragola", family: 'butterflies', moment: 'mattina', kind: 'noncomune', note: "Sulle ali ha i semini, come le fragole vere.", hint: "Rossa a puntini: la mattina si posa dove ci sono fragole.", size: [5, 8], px: 32 },
  { id: 'vanillaMoth', name: "Falena Vaniglia", family: 'butterflies', moment: 'sera', kind: 'comune', note: "Morbida e profumata. Di sera va sempre verso la luce della cucina. Al lago sceglie sempre la lanterna del pontile, mai le altre.", hint: "Di sera vola verso le luci, e profuma di dolce.", size: [3, 5], px: 28 },
  { id: 'chocolateHawkmoth', name: "Sfinge Cioccolato", family: 'butterflies', moment: 'sera', kind: 'raro', note: "Ha le ali a quadretti di cioccolato fondente. Non si mangia, giuro.", hint: "Esce col buio, scura e a quadretti come una tavoletta.", size: [8, 12], px: 36 },
  { id: 'atlasMoth', name: "La Falena Atlante", family: 'butterflies', moment: 'sera', kind: 'leggendario', note: "Una delle falene più grandi del mondo. Le sue ali sanno di cannella.", hint: "Di sera, ali enormi color cannella con le punte arricciate.", size: [20, 25], px: 56 },
  { id: 'chiliLadybug', name: "Coccinella Peperoncino", family: 'beetles', moment: 'sempre', kind: 'comune', note: "Rossa e piccante. Ha un gambetto verde in testa.", hint: "Piccola, rossa e piccante: c'è a tutte le ore.", size: [1, 2], px: 24 },
  { id: 'peaBeetle', name: "Scarabeo Pisello", family: 'beetles', moment: 'sempre', kind: 'comune', note: "Se lo tocchi rotola via, come i piselli dal piatto.", hint: "Tondo, verde e lucido: rotola via se lo sfiori.", size: [1, 2], px: 24 },
  { id: 'blackBeanBeetle', name: "Scarabeo Fagiolo Nero", family: 'beetles', moment: 'sempre', kind: 'comune', note: "Lucido come un fagiolo nero, e altrettanto tranquillo.", hint: "Nero e lucido, con una righina bianca: se ne sta tranquillo tutto il giorno.", size: [2, 3], px: 28 },
  { id: 'goliathStracciatella', name: "Golia Stracciatella", family: 'beetles', moment: 'sempre', kind: 'raro', note: "Uno degli insetti più pesanti del mondo. Questo sa di stracciatella.", hint: "Grosso, color panna a strisce di cioccolato.", size: [6, 11], px: 36 },
  { id: 'eggplantStag', name: "Cervo Volante Melanzana", family: 'beetles', moment: 'sempre', kind: 'noncomune', note: "Viola e lucido. Le sue corna sembrano il gambo di una melanzana.", hint: "Viola scuro, con le corna verdi come un gambo.", size: [4, 7], px: 32 },
  { id: 'pepperJewel', name: "Buprestide Peperone", family: 'beetles', moment: 'sempre', kind: 'noncomune', note: "Ha i tre colori dei peperoni e al sole brilla come una caramella.", hint: "Rosso, giallo e verde, e brilla al sole.", size: [2, 3], px: 28 },
  { id: 'herculesGrana', name: "Ercole Grana", family: 'beetles', moment: 'sempre', kind: 'raro', note: "Ha un corno lunghissimo e la corazza dorata a scaglie, come una forma di grana.", hint: "Ha un corno enorme e la corazza dorata a scaglie.", size: [12, 17], px: 36 },
  { id: 'pharaohScarab', name: "Lo Scarabeo del Faraone", family: 'beetles', moment: 'sempre', kind: 'leggendario', note: "Arriva da molto lontano, e porta con sé un piccolo sole.", hint: "Dicono che sia d'oro e blu, e che regga un sole tra le zampe.", size: [3, 4], px: 56 },
  { id: 'honeyBee', name: "Ape Miele", family: 'bees', moment: 'pomeriggio', kind: 'comune', note: "Fa il miele e poi lo assaggia, per sicurezza.", hint: "Il pomeriggio ronza tra i fiori con una goccia dorata.", size: [1, 2], px: 24 },
  { id: 'butterBumble', name: "Bombo Burro", family: 'bees', moment: 'pomeriggio', kind: 'comune', note: "Soffice come il burro lasciato fuori dal frigo. Ronza piano.", hint: "Giallo pallido e morbidissimo: il pomeriggio ronza piano.", size: [2, 3], px: 28 },
  { id: 'mustardWasp', name: "Vespa Senape", family: 'bees', moment: 'pomeriggio', kind: 'comune', note: "Pizzica un po', come la senape vera.", hint: "A righe gialle e marroni, il pomeriggio: occhio, pizzica.", size: [1, 2], px: 24 },
  { id: 'rosemaryBee', name: "Ape Rosmarino", family: 'bees', moment: 'pomeriggio', kind: 'noncomune', note: "Profuma di arrosto della domenica.", hint: "Verde scuro con un fiorellino blu: profuma d'arrosto.", size: [1, 2], px: 24 },
  { id: 'cinnamonHornet', name: "Calabrone Cannella", family: 'bees', moment: 'pomeriggio', kind: 'raro', note: "Grosso e profumato. Ha la pancia arrotolata come una stecca di cannella.", hint: "Grosso, marrone caldo, arrotolato come una stecca di spezia.", size: [3, 4], px: 28 },
  { id: 'hiveQueen', name: "La Regina dell'Alveare", family: 'bees', moment: 'pomeriggio', kind: 'leggendario', note: "Le api le portano il miele migliore. Lei ringrazia con un inchino.", hint: "Dicono che la regina esca solo nei pomeriggi più dorati.", size: [3, 4], px: 56 },
  { id: 'zucchiniGrasshopper', name: "Cavalletta Zucchina", family: 'hoppers', moment: 'pomeriggio', kind: 'comune', note: "Ha il fiore di zucca sulla schiena. Lo tiene per le occasioni.", hint: "A strisce verdi, con un fiore giallo sulla schiena.", size: [3, 5], px: 28 },
  { id: 'springOnionHopper', name: "Cavalletta Cipollotto", family: 'hoppers', moment: 'pomeriggio', kind: 'comune', note: "Bianca sotto e verde sopra. Fa piangere solo se la sgridi.", hint: "Bianca e verde come un cipollotto, salta nel pomeriggio.", size: [3, 5], px: 28 },
  { id: 'stickBreadstick', name: "Insetto Stecco Grissino", family: 'hoppers', moment: 'sera', kind: 'raro', note: "Se sta fermo non lo distingui da un grissino. E sta sempre fermo.", hint: "Di sera, uno stecco dorato che a guardarlo bene ha le zampe.", size: [15, 25], px: 36 },
  { id: 'lettuceMantis', name: "Mantide Lattuga", family: 'hoppers', moment: 'pomeriggio', kind: 'noncomune', note: "Sta a mani giunte tutto il giorno, girata verso il centro del lago. Forse prega per l'insalata.", hint: "Verde chiaro e tutta riccioli: sembra una foglia d'insalata.", size: [5, 8], px: 32 },
  { id: 'pepperCricket', name: "Grillo Pepe Nero", family: 'hoppers', moment: 'sera', kind: 'raro', note: "Canta così forte che pizzica il naso.", hint: "Nero a puntini: di sera canta fortissimo.", size: [2, 3], px: 28 },
  { id: 'orchidMantis', name: "La Mantide Orchidea", family: 'hoppers', moment: 'pomeriggio', kind: 'leggendario', note: "Sembra un fiore fatto di meringa. Gli altri insetti ci cascano sempre.", hint: "Il pomeriggio si nasconde tra i fiori, ed è più bella di loro.", size: [5, 7], px: 56 },
  { id: 'limeDamselfly', name: "Damigella Lime", family: 'water', moment: 'mattina', kind: 'comune', note: "Sottile e verde acido. Si posa sulle canne a fare la bella.", hint: "Sottilissima e verde lime, la mattina sulla riva.", size: [3, 4], px: 28 },
  { id: 'blueberryDragonfly', name: "Libellula Mirtillo", family: 'water', moment: 'mattina', kind: 'comune', note: "Ha la coda fatta a mirtilli, uno dopo l'altro.", hint: "Blu, con la coda a palline: la mattina vola sull'acqua.", size: [5, 7], px: 32 },
  { id: 'noodleStrider', name: "Gerride Spaghettino", family: 'water', moment: 'mattina', kind: 'comune', note: "Cammina sull'acqua con le zampe lunghe come spaghettini.", hint: "Pattina sull'acqua su zampe lunghe e sottili.", size: [1, 2], px: 24 },
  { id: 'riceDivingBeetle', name: "Ditisco Chicco di Riso", family: 'water', moment: 'mattina', kind: 'noncomune', note: "Bianco perla. Si tuffa e torna su, come il riso che bolle.", hint: "Bianco come un chicco di riso, si tuffa vicino alla riva.", size: [2, 3], px: 28 },
  { id: 'salmonDragonfly', name: "Libellula Salmone", family: 'water', moment: 'mattina', kind: 'noncomune', note: "Arancio rosa a righine bianche. Elegantissima.", hint: "Rosa salmone a righine bianche, la mattina sulle canne.", size: [6, 8], px: 32 },
  { id: 'emperorDragonfly', name: "La Libellula Imperatrice", family: 'water', moment: 'mattina', kind: 'leggendario', note: "La più grande del lago. All'alba le gocce sulle sue ali brillano tutte.", hint: "All'alba, sopra l'acqua: enorme, smeraldo e blu.", size: [10, 14], px: 56 },
  { id: 'lemonFirefly', name: "Lucciola Limone", family: 'night', moment: 'sera', kind: 'comune', note: "Fa luce gialla come una fettina di limone.", hint: "Di sera fa una lucina gialla gialla.", size: [1, 2], px: 24 },
  { id: 'curryFirefly', name: "Lucciola Curry", family: 'night', moment: 'sera', kind: 'comune', note: "Fa una luce arancione e calda. Profuma di spezie.", hint: "Di sera, una lucina arancione che sa di spezie.", size: [1, 2], px: 24 },
  { id: 'potatoMoleCricket', name: "Grillotalpa Patata", family: 'night', moment: 'sera', kind: 'noncomune', note: "Scava tutta la notte. Di giorno sembra proprio una patata.", hint: "Di notte scava, e sembra una patata con le zampe.", size: [3, 5], px: 28 },
  { id: 'mozzarellaFirefly', name: "Lucciola Mozzarella", family: 'night', moment: 'sera', kind: 'noncomune', note: "Ha la coda tonda e bianca. Fa una luce morbida morbida.", hint: "Di sera, una luce bianca e tonda.", size: [1, 2], px: 24 },
  { id: 'lanternFirefly', name: "Lucciola Lanterna", family: 'night', moment: 'sera', kind: 'raro', note: "Si porta dietro una lanterna di carta, come le bancarelle di notte.", hint: "Di notte gira con una piccola lanterna rossa.", size: [2, 3], px: 28 },
  { id: 'cometFirefly', name: "La Lucciola Cometa", family: 'night', moment: 'sera', kind: 'leggendario', note: "Lascia una scia di zucchero dorato. Esprimi un desiderio.", hint: "Di notte lascia una scia dorata, come una stella cadente.", size: [3, 5], px: 56 },
];

/**
 * The Minuscoli (decided 8/12, reference/docs/lago-ricette.md "Passo 3"): the tiny creatures of the
 * Prato Alto, the small world behind the crack of the Island's stump. Seen only when she is as
 * small as an ant; caught like the insects of the lake (the same chase, quizzes and net), never
 * at the lake (and the lake's never there). Their own part of the Bestiario and a corner of the
 * museum's insect hall. Always out (the Prato Alto has no time of day). Sizes in mm (`unit`). Names and lines: Claude's drafts, to be approved by
 * the developer. Ids are for ever.
 */
export const TINY_INSECTS: readonly Insect[] = [
  { id: 'crumbMite', name: 'Acaro Briciola', family: 'tiny', moment: 'sempre', kind: 'comune', note: 'Vive dentro una briciola di biscotto. Quando la finisce, trasloca nella briciola accanto.', hint: 'Tondo, dorato e un po’ friabile: abita dove cadono le briciole.', size: [1, 3], unit: 'mm', px: 24 },
  { id: 'sesameLadybug', name: 'Coccinella Sesamo', family: 'tiny', moment: 'sempre', kind: 'comune', note: 'Al posto dei puntini ha i semi di sesamo. Li conta ogni mattina: sono sempre sette.', hint: 'Una coccinella chiara, coi semini al posto dei puntini.', size: [2, 4], unit: 'mm', px: 24 },
  { id: 'dewSnail', name: 'Chiocciolina Rugiada', family: 'tiny', moment: 'sempre', kind: 'comune', note: 'Si porta in giro una goccia di rugiada come casetta. Quando piove, fa le valigie.', hint: 'Lentissima, con una goccia trasparente sulla schiena.', size: [3, 6], unit: 'mm', px: 24, flies: false },
  { id: 'pepperFlea', name: 'Pulce Pepe Nero', family: 'tiny', moment: 'sempre', kind: 'comune', note: 'Salta così in alto che ogni tanto atterra dentro una ricetta. Nessuno se ne accorge.', hint: 'Piccolissima e nera: salta via appena ti avvicini.', size: [1, 2], unit: 'mm', px: 24, flies: true },
  { id: 'aphidPea', name: 'Afide Pisello', family: 'tiny', moment: 'sempre', kind: 'comune', note: 'Tondo e verde, rotola invece di camminare. Dice che è più comodo.', hint: 'Verde e tondo come un pisello: rotola.', size: [2, 4], unit: 'mm', px: 24 },
  { id: 'saltSpringtail', name: 'Collembolo Sale', family: 'tiny', moment: 'sempre', kind: 'noncomune', note: 'Bianco come un granello di sale grosso. Quando si spaventa, scatta come un pizzico buttato in pentola.', hint: 'Un granello bianco che scatta via all’improvviso.', size: [1, 3], unit: 'mm', px: 24, flies: true },
  { id: 'poppyWeevil', name: 'Punteruolo Papavero', family: 'tiny', moment: 'sempre', kind: 'noncomune', note: 'Ha il naso lungo e i semi di papavero sulla schiena. Il naso lo usa per annusare le torte.', hint: 'Naso lunghissimo e la schiena puntinata di semini neri.', size: [3, 5], unit: 'mm', px: 28 },
  { id: 'mossBear', name: 'Orsetto d’Acqua Muschio', family: 'tiny', moment: 'sempre', kind: 'noncomune', note: 'Il tardigrado: resiste al gelo, al caldo, al vuoto. Ma non a una carezza sul pancino.', hint: 'Paffuto, otto zampette e un cappottino di muschio.', size: [1, 1], unit: 'mm', px: 28 },
  { id: 'riceMoth', name: 'Falenina Chicco di Riso', family: 'tiny', moment: 'sempre', kind: 'noncomune', note: 'Ha le ali bianche e lisce come chicchi di riso. Svolazza sempre verso la pentola più vicina.', hint: 'Ali bianche e lisce, a forma di chicco.', size: [4, 8], unit: 'mm', px: 28, flies: true },
  { id: 'saffronFirefly', name: 'Lucciola Zafferano', family: 'tiny', moment: 'sempre', kind: 'raro', note: 'Fa una luce color zafferano. Dove si posa, tutto sa un po’ di risotto alla milanese.', hint: 'Una lucina dorata che sa di risotto.', size: [5, 9], unit: 'mm', px: 28, flies: true },
  { id: 'caramelBeetle', name: 'Scarabeo Caramello', family: 'tiny', moment: 'sempre', kind: 'raro', note: 'La corazza è di caramello lucido. D’estate diventa un po’ appiccicoso e se ne vergogna.', hint: 'Lucido, ambrato e un po’ appiccicoso.', size: [6, 11], unit: 'mm', px: 28 },
  { id: 'sugarQueenBee', name: 'La Regina di Zucchero', family: 'tiny', moment: 'sempre', kind: 'leggendario', note: 'Un’ape di zucchero filato con la coroncina. Quando ronza, nell’aria resta un profumo di luna park.', hint: 'Dicono che nel Prato Alto voli una regina tutta di zucchero.', size: [8, 12], unit: 'mm', px: 32, flies: true },
];

/** "4 cm", "3 mm": a size with its unit. */
export const sizeText = (n: number, unit?: 'mm'): string => `${n} ${unit ?? 'cm'}`;

/** Every insect, the lake's and the Minuscoli: for the things that look one up by id. */
export const ALL_INSECTS: readonly Insect[] = [...INSECTS, ...TINY_INSECTS];

/** Where insects are caught: the shores of the lake, or the Prato Alto (each its own). */
export type Field = 'lago' | 'prato';

/** The insects of a place. */
export const insectsOf = (field: Field): readonly Insect[] => (field === 'prato' ? TINY_INSECTS : INSECTS);

/** Where this insect lives. */
export const fieldOf = (id: string): Field => (TINY_INSECTS.some((i) => i.id === id) ? 'prato' : 'lago');

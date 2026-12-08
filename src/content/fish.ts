import type { FishKind } from '../core/books';

/**
 * The fish of the recipe lake: each has a torn piece of a recipe page in its mouth. The rarity is
 * the mechanic (core/books.ts: answers, pieces); the species is only looks, a name, a line and the
 * collection in the Bestiario. Ids are for ever (they end up in the save): add, never rename.
 * Sprites: src/assets/sprites/fish/<id>.png; until there is one, the drawing of its rarity.
 */
export interface Species {
  readonly id: string;
  readonly name: string;
  readonly kind: FishKind;
  /** a funny line, shown the first time she catches it and in the Bestiario */
  readonly note: string;
  /** what the Bestiario says while it is still a silhouette (flavour, not a rule) */
  readonly hint: string;
  /** how big one can be, in cm: [smallest, biggest] */
  readonly size: readonly [number, number];
}

export const FISH_SPECIES: readonly Species[] = [
  { id: 'bookmarkMinnow', name: 'Pesciolino Segnalibro', kind: 'comune', note: 'Si infila tra le pagine e non si ricorda mai dove era rimasto. Una volta era il segnalibro di un libro molto grosso.', hint: "Dicono che si perda tra le pagine di un libro e non ritrovi più il segno.", size: [4, 9] },
  { id: 'crumbGoldfish', name: 'Carassio Briciola', kind: 'comune', note: 'Segue le briciole di pane. Non sa che a volte portano a un amo.', hint: "Segue una scia di briciole, ovunque porti.", size: [6, 14] },
  { id: 'inkBleak', name: "Alborella d'Inchiostro", kind: 'comune', note: 'Quando si spaventa lascia una macchia. Nessuno la legge. Eppure ha sempre la stessa forma: una parola, in una lingua che non conosci.', hint: "Dicono che, quando si spaventa, lasci una macchia scura nell'acqua.", size: [8, 15] },
  { id: 'ladleGoby', name: 'Ghiozzo Mestolo', kind: 'comune', note: 'Ha la testa a forma di mestolo. Ottimo per assaggiare il brodo del lago.', hint: "Ha la testa fatta apposta per assaggiare il brodo.", size: [8, 18] },
  { id: 'tagliatellePerch', name: 'Persico Tagliatella', kind: 'comune', note: 'Le sue strisce sono tirate a mano, sottili come vuole la nonna.', hint: "Ha le strisce sottili, tirate a mano come una sfoglia.", size: [15, 35] },
  { id: 'oreganoRoach', name: 'Triotto Origano', kind: 'comune', note: 'Profuma di pizza. Gli altri pesci lo seguono e non sanno perché.', hint: "Dove passa lui, il lago profuma di pizza.", size: [12, 30] },
  { id: 'tomatoRudd', name: 'Scardola Pomodoro', kind: 'comune', note: 'Matura al sole sul pelo dell’acqua. Rossa al punto giusto.', hint: "Si scalda al sole sul pelo dell'acqua finché non diventa rosso.", size: [12, 28] },
  { id: 'loafFish', name: 'Pesce Pagnotta', kind: 'comune', note: 'Lievita quando è contento. Oggi è molto contento.', hint: "Quando è contento si gonfia come un impasto che lievita.", size: [15, 30] },
  { id: 'pencilChub', name: 'Cavedano Matita', kind: 'comune', note: 'Prende appunti sulle ricette. Se sbaglia, si cancella con la coda.', hint: "Prende appunti, e quando sbaglia cancella con la coda.", size: [15, 40] },
  { id: 'friedEggFish', name: 'Pesce Uovo al Tegamino', kind: 'comune', note: 'Nuota sempre a pancia in su. Il tuorlo non si rompe mai.', hint: "Nuota a pancia in su, con un tuorlo che non si rompe mai.", size: [8, 16] },
  { id: 'sushiKoi', name: 'Koi Sushi', kind: 'noncomune', note: 'Porta un’alga intorno alla pancia con grande eleganza.', hint: "Porta una fascia di alga intorno alla pancia, con eleganza.", size: [30, 60] },
  { id: 'sombreroFish', name: 'Pesce Sombrero', kind: 'noncomune', note: 'Non si sa dove abbia preso il cappello. Gli sta benissimo. Era di qualcuno: l’ha trovato sul fondo, tanto tempo fa.', hint: "Ha un cappello a tesa larga. Nessuno sa dove l'abbia preso.", size: [20, 45] },
  { id: 'saffronTrout', name: 'Trota allo Zafferano', kind: 'noncomune', note: 'Ogni puntino è una spezia diversa. Ne conta più di trenta: le stesse di un mercato dall’altra parte del mondo.', hint: "Ha un puntino per ogni spezia: più di trenta.", size: [25, 55] },
  { id: 'spaghettiEel', name: 'Anguilla Spaghetto', kind: 'noncomune', note: 'Lunghissima. Si attorciglia sulla forchetta, se gliela porgi.', hint: "Lunghissimo, e si attorciglia volentieri su una forchetta.", size: [60, 120] },
  { id: 'forkPike', name: 'Luccio Forchetta', kind: 'noncomune', note: 'Ha la coda a tre punte. Mangia sempre composto.', hint: "La sua coda finisce con tre punte.", size: [40, 90] },
  { id: 'meatballPuffer', name: 'Pesce Palla Polpetta', kind: 'noncomune', note: 'Se si arrabbia si gonfia. Con la foglia di basilico è ancora più tondo.', hint: "Se lo fai arrabbiare diventa tondo tondo, con una foglia verde in testa.", size: [10, 25] },
  { id: 'cinnamonChar', name: 'Salmerino alla Cannella', kind: 'noncomune', note: 'Lascia una scia che sa di dolce appena sfornato.', hint: "Dove passa, l'acqua sa di dolce appena sfornato.", size: [25, 50] },
  { id: 'readingAngler', name: 'Rana Pescatrice Lettrice', kind: 'raro', note: 'Legge in fondo al lago, al lume di candela. Gli occhiali li ha trovati lì.', hint: "Sul fondo del lago c'è una lucina accesa: qualcuno legge fino a tardi.", size: [40, 90] },
  { id: 'parchmentSturgeon', name: 'Storione Pergamena', kind: 'raro', note: 'Antichissimo: sulle squame ci sono ricette che nessuno ricorda più. La calligrafia è la stessa del secchio sul pontile.', hint: "Antichissimo, con ricette dimenticate scritte sulle squame.", size: [90, 200] },
  { id: 'sprinkleFish', name: 'Pesce Confetto', kind: 'raro', note: 'Coperto di zuccherini. È dolce, ma solo di carattere.', hint: "Coperto di zuccherini colorati, ma dolce solo di carattere.", size: [20, 40] },
  { id: 'beerCarp', name: 'Carpa Boccale', kind: 'raro', note: 'Ha la schiuma sulla schiena. Viene da un lago lontano, a est. Così dice lui: in realtà da qui non se n’è mai andato.', hint: "Ha la schiuma sulla schiena e viene da un lago lontano, a est.", size: [40, 85] },
  { id: 'tableclothRay', name: 'Razza Tovaglia', kind: 'raro', note: 'Quando si stende sul fondo, i pesci si siedono intorno per mangiare. Ha l’orlo ricamato a mano, con un’iniziale nell’angolo.', hint: "Quando si stende sul fondo, gli altri pesci ci si siedono intorno.", size: [80, 180] },
  { id: 'grandChef', name: 'Il Gran Cuoco', kind: 'leggendario', note: 'Il re del lago. Dicono che abbia scritto la prima ricetta del mondo. Di sicuro, sulla pinna ha una firma che l’acqua non è mai riuscita a cancellare.', hint: "Il re del lago. Si dice che abbia scritto la prima ricetta del mondo.", size: [150, 250] },
  { id: 'recipeLeviathan', name: 'Il Leviatano Ricettario', kind: 'leggendario', note: 'Un libro così vecchio che ha imparato a nuotare.', hint: "Un libro così vecchio che, un giorno, ha imparato a nuotare.", size: [200, 400] },
  // the second wave: not only fish
  { id: 'teacupHermit', name: 'Paguro Tazzina', kind: 'comune', note: 'Ha trovato casa in una tazzina da caffè. Ogni tanto profuma di moka.', hint: "Vive in una casa di porcellana, col manico.", size: [3, 8] },
  { id: 'spoonCrab', name: 'Granchio Cucchiaio', kind: 'comune', note: 'Ha due cucchiai al posto delle chele. Assaggia tutto quello che trova.', hint: "Al posto delle chele ha qualcosa che si usa a tavola.", size: [5, 14] },
  { id: 'cookieStar', name: 'Stella Biscotto', kind: 'comune', note: 'Una stella marina di pasta frolla. Non inzupparla nel latte: si offende.', hint: "Una stella del fondale che non va inzuppata nel latte.", size: [6, 15] },
  { id: 'apronShrimp', name: 'Gamberetto Grembiule', kind: 'comune', note: 'Sempre col grembiule allacciato: pronto a cucinare, anche sott’acqua.', hint: "Ha sempre il grembiule allacciato, anche sott'acqua.", size: [3, 9] },
  { id: 'mozzarellaClam', name: 'Vongola Mozzarella', kind: 'comune', note: 'Dentro non ha una perla: ha una mozzarella. Molto più utile.', hint: "Dentro non nasconde una perla, ma qualcosa di più buono.", size: [4, 10] },
  { id: 'whiskTadpole', name: 'Girino Frusta', kind: 'comune', note: 'Quando nuota veloce monta l’acqua a neve.', hint: "Quando nuota veloce, l'acqua monta come la panna.", size: [2, 6] },
  { id: 'pannaCottaJelly', name: 'Medusa Panna Cotta', kind: 'noncomune', note: 'Trema tutta quando la guardi. Con i frutti di bosco sopra, è perfetta.', hint: "Trema tutta quando la guardi, e ha i frutti di bosco sopra.", size: [15, 35] },
  { id: 'cannoloSeahorse', name: 'Cavalluccio Cannolo', kind: 'noncomune', note: 'Croccante fuori, cremoso dentro. Con la ciliegina in testa.', hint: "Croccante fuori, cremoso dentro, con una ciliegina in testa.", size: [8, 20] },
  { id: 'ladleOctopus', name: 'Polpo Otto Mestoli', kind: 'noncomune', note: 'Otto braccia, otto mestoli: gira il sugo di otto pentole insieme.', hint: "Ha otto braccia, e ognuna gira un sugo diverso.", size: [40, 100] },
  { id: 'strawberryAxolotl', name: 'Axolotl Fragola', kind: 'noncomune', note: 'Sorride sempre. Nessuno sa perché, ma è contagioso.', hint: "Rosa come una fragola, e sorride sempre.", size: [12, 28] },
  { id: 'tartTurtle', name: 'Tartaruga Crostata', kind: 'noncomune', note: 'Il guscio è una crostata alla marmellata. Lenta, ma cotta a puntino.', hint: "Lenta, con un guscio alla marmellata cotto a puntino.", size: [25, 60] },
  { id: 'rollingPinShark', name: 'Squalo Mattarello', kind: 'raro', note: 'Stende la sfoglia sul fondo del lago. Sottilissima.', hint: "Stende la sfoglia sul fondo, sottilissima.", size: [100, 220] },
  { id: 'inkSquid', name: 'Calamaro Calligrafo', kind: 'raro', note: 'Scrive le ricette con il suo inchiostro. Che bella grafia. Peccato che non sia la sua: l’ha copiata da qualcuno.', hint: "Scrive le ricette in bella grafia, col suo inchiostro.", size: [40, 110] },
  { id: 'nutcrackerLobster', name: 'Astice Schiaccianoci', kind: 'raro', note: 'A Natale apre le noci per tutto il lago. Il fiocco se l’è messo da solo.', hint: "A Natale apre le noci per tutto il lago, col fiocco in testa.", size: [30, 70] },
  { id: 'panettoneWhale', name: 'La Balena Panettone', kind: 'leggendario', note: 'Enorme, gentile, sa di canditi. Quando sbuffa, nevica zucchero a velo.', hint: "Enorme e gentile: quando sbuffa, nevica zucchero a velo.", size: [300, 600] },
  { id: 'pantryKraken', name: 'Il Kraken della Dispensa', kind: 'leggendario', note: 'Tiene in ordine tutte le marmellate del lago. Non ne ha mai persa una.', hint: "Tiene in ordine tutte le marmellate del lago, senza perderne una.", size: [250, 500] },
];

/**
 * The fish of the Deep Waters (decided 8/12, reference/docs/lago-ricette.md): fished from the
 * trawler with "Tira e molla", never at the lake (and the lake's never here). Same rarities, same
 * piece in the mouth, their own part of the Bestiario and their corner of the museum ("Abissi").
 * Names and lines: Claude's drafts, to be approved by the developer. Ids are for ever.
 */
export const DEEP_SPECIES: readonly Species[] = [
  { id: 'soupLantern', name: 'Pesce Lanterna Brodino', kind: 'comune', note: 'Si porta dietro una bolla di brodo caldo per farsi luce. Al buio, l’abisso profuma di domenica.', hint: 'Nel buio, una lucina che profuma di brodo.', size: [6, 14] },
  { id: 'gummyJelly', name: 'Medusa Caramella', kind: 'comune', note: 'Controluce sembra alla fragola. Non è alla fragola: non provarci.', hint: 'Trasparente e gommosa come una caramella.', size: [5, 12] },
  { id: 'breadstickEel', name: 'Anguilla Grissino', kind: 'comune', note: 'Lunga, dritta e croccante. Quando si spezza in due fa finta di niente.', hint: 'Lunga e sottile, coi granelli di sale sulla schiena.', size: [30, 70] },
  { id: 'oliveFish', name: 'Pesce Oliva', kind: 'comune', note: 'Tondo e verde, con un peperoncino al posto dell’occhio. Ha lo sguardo un po’ piccante.', hint: 'Tondo e verde, con un occhio rosso.', size: [4, 9] },
  { id: 'teabagRay', name: 'Razzetta Bustina', kind: 'comune', note: 'Dove passa, l’acqua sa di tè. L’etichetta della coda è vuota: aspetta ancora un nome.', hint: 'Quadrata come una bustina, con un filo per coda.', size: [8, 18] },
  { id: 'shellPasta', name: 'Lumacone Conchiglia', kind: 'comune', note: 'Ha preso casa in una conchiglia di pasta. Al dente, ci tiene a dirlo.', hint: 'Vive in una casa di pasta, cotta al dente.', size: [3, 8] },
  { id: 'riceCrab', name: 'Granchio Chicco di Riso', kind: 'comune', note: 'Piccolo e bianco, mai da solo: quando passano in mille, il fondale sembra un risotto.', hint: 'Piccolo e bianco come un chicco di riso, e mai da solo.', size: [2, 6] },
  { id: 'meringueSquid', name: 'Calamaretto Meringa', kind: 'comune', note: 'Leggerissimo, a ciuffi. Si scioglie solo se gli fai un complimento.', hint: 'Bianco a ciuffi, con le punte dorate dal forno.', size: [10, 25] },
  { id: 'cheesePuffer', name: 'Pesce Palla Forma di Formaggio', kind: 'noncomune', note: 'Quando si gonfia, i buchi si allargano. E da ogni buco esce un’arietta che sa di fonduta.', hint: 'Giallo e tondo, pieno di buchi.', size: [15, 35] },
  { id: 'pretzelSeahorse', name: 'Cavalluccio Brezel', kind: 'noncomune', note: 'Da piccolo si è annodato da solo e ormai sta bene così.', hint: 'Un cavalluccio dorato, annodato su se stesso.', size: [8, 20] },
  { id: 'porciniJelly', name: 'Medusa Porcino', kind: 'noncomune', note: 'Nel bosco sarebbe un fungo. Qui sotto ha deciso di nuotare.', hint: 'Una medusa col cappello marrone, come quelli del bosco.', size: [20, 45] },
  { id: 'saffronOctopus', name: 'Polpo allo Zafferano', kind: 'noncomune', note: 'Otto braccia e un mestolo solo: quello non lo presta a nessuno.', hint: 'Giallo oro a puntini rossi, e non molla mai il suo mestolo.', size: [40, 100] },
  { id: 'mixerEel', name: 'Anguilla Frullino', kind: 'noncomune', note: 'Quando si emoziona fa scintille e monta tutto: acqua, sabbia e pesciolini.', hint: 'Fa scintille azzurre e monta l’acqua come una frusta.', size: [50, 110] },
  { id: 'quicheCrab', name: 'Granchio Quiche', kind: 'noncomune', note: 'Il guscio è una torta salata dorata. Gli altri granchi lo guardano, all’ora di pranzo.', hint: 'Ha il guscio dorato e friabile come una torta salata.', size: [12, 28] },
  { id: 'chandelierAngler', name: 'Rana Pescatrice Lampadario', kind: 'raro', note: 'In fondo all’abisso ha arredato casa con gusto: un lampadario di candele, sempre acceso.', hint: 'Laggiù qualcuno ha appeso un lampadario, con le candele accese.', size: [40, 90] },
  { id: 'teapotNautilus', name: 'Nautilo Teiera', kind: 'raro', note: 'Dal beccuccio esce vapore anche sott’acqua. Alle cinque in punto, fischia.', hint: 'Una conchiglia di porcellana che fischia alle cinque.', size: [15, 30] },
  { id: 'weddingCakeTurtle', name: 'Tartaruga Torta Nuziale', kind: 'raro', note: 'Porta tre piani di torta sulla schiena e non ha mai perso una briciola.', hint: 'Ha il guscio a piani, bianco e rosa, da grandi occasioni.', size: [50, 120] },
  { id: 'sprinkleWhaleShark', name: 'Squalo Balena Gelato', kind: 'raro', note: 'Enorme e gentilissimo. Mangia solo zuccherini: per questo è così colorato.', hint: 'Enorme, rosa fragola, con le macchie di zuccherini.', size: [400, 900] },
  { id: 'ovenDragonfish', name: 'Il Pesce Drago Forno a Legna', kind: 'leggendario', note: 'Nella sua bocca il fuoco non si spegne mai, nemmeno in fondo al mare. Nessuno sa cosa ci cuocia.', hint: 'Nel buio più fondo brilla una bocca rossa come un forno a legna.', size: [150, 300] },
  { id: 'lanternQueen', name: 'La Regina delle Lanterne', kind: 'leggendario', note: 'Regna sull’abisso con una corona di lanterne di carta. Ognuna è un pesce che si era perso e che lei ha riportato a casa.', hint: 'Dicono che nell’abisso regni qualcuno con una corona di luci.', size: [300, 700] },
];

/** Where she fishes: the recipe lake or the Deep Waters (each its own fish). */
export type Water = 'lago' | 'abissi';

/** The fish of a water. */
export const speciesOf = (water: Water): readonly Species[] => (water === 'abissi' ? DEEP_SPECIES : FISH_SPECIES);

/** Every fish, the lake's and the deep ones: for the things that look one up by id. */
export const ALL_FISH: readonly Species[] = [...FISH_SPECIES, ...DEEP_SPECIES];

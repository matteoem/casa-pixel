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
}

export const FISH_SPECIES: readonly Species[] = [
  { id: 'bookmarkMinnow', name: 'Pesciolino Segnalibro', kind: 'comune', note: 'Si infila tra le pagine e non si ricorda mai dove era rimasto.' },
  { id: 'crumbGoldfish', name: 'Carassio Briciola', kind: 'comune', note: 'Segue le briciole di pane. Non sa che a volte portano a un amo.' },
  { id: 'inkBleak', name: "Alborella d'Inchiostro", kind: 'comune', note: 'Quando si spaventa lascia una macchia. Nessuno la legge.' },
  { id: 'ladleGoby', name: 'Ghiozzo Mestolo', kind: 'comune', note: 'Ha la testa a forma di mestolo. Ottimo per assaggiare il brodo del lago.' },
  { id: 'tagliatellePerch', name: 'Persico Tagliatella', kind: 'comune', note: 'Le sue strisce sono tirate a mano, sottili come vuole la nonna.' },
  { id: 'oreganoRoach', name: 'Triotto Origano', kind: 'comune', note: 'Profuma di pizza. Gli altri pesci lo seguono e non sanno perché.' },
  { id: 'tomatoRudd', name: 'Scardola Pomodoro', kind: 'comune', note: 'Matura al sole sul pelo dell’acqua. Rossa al punto giusto.' },
  { id: 'loafFish', name: 'Pesce Pagnotta', kind: 'comune', note: 'Lievita quando è contento. Oggi è molto contento.' },
  { id: 'pencilChub', name: 'Cavedano Matita', kind: 'comune', note: 'Prende appunti sulle ricette. Se sbaglia, si cancella con la coda.' },
  { id: 'friedEggFish', name: 'Pesce Uovo al Tegamino', kind: 'comune', note: 'Nuota sempre a pancia in su. Il tuorlo non si rompe mai.' },
  { id: 'sushiKoi', name: 'Koi Sushi', kind: 'noncomune', note: 'Porta un’alga intorno alla pancia con grande eleganza.' },
  { id: 'sombreroFish', name: 'Pesce Sombrero', kind: 'noncomune', note: 'Non si sa dove abbia preso il cappello. Gli sta benissimo.' },
  { id: 'saffronTrout', name: 'Trota allo Zafferano', kind: 'noncomune', note: 'Ogni puntino è una spezia diversa. Ne conta più di trenta.' },
  { id: 'spaghettiEel', name: 'Anguilla Spaghetto', kind: 'noncomune', note: 'Lunghissima. Si attorciglia sulla forchetta, se gliela porgi.' },
  { id: 'forkPike', name: 'Luccio Forchetta', kind: 'noncomune', note: 'Ha la coda a tre punte. Mangia sempre composto.' },
  { id: 'meatballPuffer', name: 'Pesce Palla Polpetta', kind: 'noncomune', note: 'Se si arrabbia si gonfia. Con la foglia di basilico è ancora più tondo.' },
  { id: 'cinnamonChar', name: 'Salmerino alla Cannella', kind: 'noncomune', note: 'Lascia una scia che sa di dolce appena sfornato.' },
  { id: 'readingAngler', name: 'Rana Pescatrice Lettrice', kind: 'raro', note: 'Legge in fondo al lago, al lume di candela. Gli occhiali li ha trovati lì.' },
  { id: 'parchmentSturgeon', name: 'Storione Pergamena', kind: 'raro', note: 'Antichissimo: sulle squame ci sono ricette che nessuno ricorda più.' },
  { id: 'sprinkleFish', name: 'Pesce Confetto', kind: 'raro', note: 'Coperto di zuccherini. È dolce, ma solo di carattere.' },
  { id: 'beerCarp', name: 'Carpa Boccale', kind: 'raro', note: 'Ha la schiuma sulla schiena. Viene da un lago lontano, a est.' },
  { id: 'tableclothRay', name: 'Razza Tovaglia', kind: 'raro', note: 'Quando si stende sul fondo, i pesci si siedono intorno per mangiare.' },
  { id: 'grandChef', name: 'Il Gran Cuoco', kind: 'leggendario', note: 'Il re del lago. Dicono che abbia scritto la prima ricetta del mondo.' },
  { id: 'recipeLeviathan', name: 'Il Leviatano Ricettario', kind: 'leggendario', note: 'Un libro così vecchio che ha imparato a nuotare.' },
  // the second wave: not only fish
  { id: 'teacupHermit', name: 'Paguro Tazzina', kind: 'comune', note: 'Ha trovato casa in una tazzina da caffè. Ogni tanto profuma di moka.' },
  { id: 'spoonCrab', name: 'Granchio Cucchiaio', kind: 'comune', note: 'Ha due cucchiai al posto delle chele. Assaggia tutto quello che trova.' },
  { id: 'cookieStar', name: 'Stella Biscotto', kind: 'comune', note: 'Una stella marina di pasta frolla. Non inzupparla nel latte: si offende.' },
  { id: 'apronShrimp', name: 'Gamberetto Grembiule', kind: 'comune', note: 'Sempre col grembiule allacciato: pronto a cucinare, anche sott’acqua.' },
  { id: 'mozzarellaClam', name: 'Vongola Mozzarella', kind: 'comune', note: 'Dentro non ha una perla: ha una mozzarella. Molto più utile.' },
  { id: 'whiskTadpole', name: 'Girino Frusta', kind: 'comune', note: 'Quando nuota veloce monta l’acqua a neve.' },
  { id: 'pannaCottaJelly', name: 'Medusa Panna Cotta', kind: 'noncomune', note: 'Trema tutta quando la guardi. Con i frutti di bosco sopra, è perfetta.' },
  { id: 'cannoloSeahorse', name: 'Cavalluccio Cannolo', kind: 'noncomune', note: 'Croccante fuori, cremoso dentro. Con la ciliegina in testa.' },
  { id: 'ladleOctopus', name: 'Polpo Otto Mestoli', kind: 'noncomune', note: 'Otto braccia, otto mestoli: gira il sugo di otto pentole insieme.' },
  { id: 'strawberryAxolotl', name: 'Axolotl Fragola', kind: 'noncomune', note: 'Sorride sempre. Nessuno sa perché, ma è contagioso.' },
  { id: 'tartTurtle', name: 'Tartaruga Crostata', kind: 'noncomune', note: 'Il guscio è una crostata alla marmellata. Lenta, ma cotta a puntino.' },
  { id: 'rollingPinShark', name: 'Squalo Mattarello', kind: 'raro', note: 'Stende la sfoglia sul fondo del lago. Sottilissima.' },
  { id: 'inkSquid', name: 'Calamaro Calligrafo', kind: 'raro', note: 'Scrive le ricette con il suo inchiostro. Che bella grafia.' },
  { id: 'nutcrackerLobster', name: 'Astice Schiaccianoci', kind: 'raro', note: 'A Natale apre le noci per tutto il lago. Il fiocco se l’è messo da solo.' },
  { id: 'panettoneWhale', name: 'La Balena Panettone', kind: 'leggendario', note: 'Enorme, gentile, sa di canditi. Quando sbuffa, nevica zucchero a velo.' },
  { id: 'pantryKraken', name: 'Il Kraken della Dispensa', kind: 'leggendario', note: 'Tiene in ordine tutte le marmellate del lago. Non ne ha mai persa una.' },
];

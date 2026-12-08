/**
 * The words of the boat at the pier and of its parts (core/boat.ts decides). Her first look is
 * FLAVOR.barcaLago, the canal's reeds FLAVOR.canneCanale. The register is the lake's forest
 * (FLAVOR.boscoLago): short, a little mysterious, never a list of tasks, never a stage number.
 * BOZZA 8/12: every line still to be read by the developer.
 */
import type { BoatPart } from '../core/boat';

/** what each repair fits, for the question before paying (stage 1-3, in order) */
export const BOAT_STAGE_NAMES = ['lo scafo', 'la cabina col motorino', 'la gru col gancio'] as const;

/** the parts as they come out of the water, the hive, the bucket */
export const PART_NAMES: Record<BoatPart, string> = {
  planks: 'Assi di legno',
  wax: 'Cera d’api',
  motor: 'Un vecchio motorino',
  hook: 'Un gancio arrugginito',
};

export const BOAT_LINES = {
  /** at the boat, the canal not seen yet: she only looks */
  looking: ['La barchetta dondola piano, legata al pontile.', 'Chissà da quanto tempo nessuno ci sale.'],
  /** the boat and the canal, both seen: the idea */
  idea: ['Il canale a nord… con una barca si potrebbe risalire.', 'Chissà che pesci ci sono di là. Quelli del lago ormai li conosco quasi tutti.', 'Se solo riuscissi a rimetterla in sesto…'],
  /** what is still missing: vague at first, clearer after a couple of days without progress */
  need: {
    planks: { vague: 'Il fondo è marcio. Ci vorrebbe del legno buono.', clear: 'Quelle assi che galleggiano alla foce del canale… e se provassi a pescarle?' },
    wax: { vague: 'E qualcosa di appiccicoso, per chiudere le fessure.', clear: 'Le api dell’arnia… la loro cera chiuderebbe ogni fessura.' },
    motor: { vague: 'Con un motorino arriverei ovunque. Chissà se qualcuno ne ha mai perso uno, da queste parti…', clear: 'Alla foce del canale salgono delle bolle, sempre nello stesso punto. Come se sul fondo ci fosse qualcosa.' },
    hook: { vague: 'Alla gru manca il gancio. Questo non lo porta il canale: dev’essere qui da qualche parte, al lago.', clear: 'Nel secchio sul pontile c’è di tutto, sotto la carta piegata… e se ci fosse anche un gancio?' },
  } satisfies Record<BoatPart, { vague: string; clear: string }>,
  /** all the parts of the next repair in hand (stage 1-3) */
  ready: ['Assi e cera: per lo scafo c’è tutto.', 'Il motorino c’è. La cabina gli farà da casa.', 'Con questo gancio la gru è completa.'],
  /** a repair done today (stage 1-2, the one just done) */
  tomorrow: ['Lo scafo tiene. Per oggi basta: la cera deve asciugare.', 'Il motorino tossisce, poi gira. Per oggi basta così.'],
  /** the third repair done: the canal is open (the reeds are gone) */
  channel: ['Con un peschereccio così, le canne del canale non sono più un problema.', 'Per salire basta premere A qui al pontile.'],
  /** what each repair becomes, in the celebration */
  done: ['Lo scafo è come nuovo!', 'Cabina e motorino al loro posto!', 'Un peschereccio vero!'],
  /** the first time she crosses the bridge */
  bridge: ['Questo ponte… prima non c’era. Ne sono quasi sicura.', 'Sotto, l’acqua scorre verso nord. Da lassù arriva un odore che non è di lago.'],
  /** something heavy on the hook at the canal's mouth */
  hooked: {
    planks: ['Ha abboccato qualcosa… è pesante, e non si muove come un pesce.'],
    motor: ['Qualcosa di pesante, giù sul fondo. Non si muove per niente.'],
  } satisfies Partial<Record<BoatPart, readonly string[]>>,
  /** a cast at the mouth that went wrong (A too early, too late) */
  early: ['Troppo presto: la lenza è tornata su vuota.'],
  late: ['Troppo tardi: qualunque cosa fosse, è rimasta giù.'],
  /** the quizzes lost: back under */
  lost: ['La lenza ha ceduto: è tornato giù.', 'Però è ancora lì, sotto l’acqua. Lo si sente.'],
  /** what she thinks of each part found (planks: with or without the idea of the boat) */
  found: {
    planks: 'Bagnate, ma il legno è sano. Proprio quello che serviva alla barca.',
    planksNoIdea: 'Bagnate, ma il legno è sano. Chissà a cosa possono servire…',
    wax: 'Una cera densa, che profuma di miele e di spezie.',
    motor: 'Pieno d’alghe e di ruggine. Eppure, a girare l’elica, gira. È arrivato dal canale, da nord.',
    hook: 'Qualcuno l’ha messo da parte con cura, tanto tempo fa.',
  },
  /** at the hive, when the wax is waiting */
  hive: ['Sul bordo dell’arnia c’è un pezzetto di cera, già staccato.', 'Come se le api avessero capito a cosa serve.'],
  /** at the bucket, when the hook is waiting */
  bucket: ['Sotto la carta piegata, in fondo al secchio, c’è qualcosa di pesante.'],
  /** A from the boat on the lake, away from the pier: the lake is fished from the shore */
  shore: ['Nel lago si pesca dalla riva.', 'Per scendere torno al pontile.'],
  /** the first time aboard (8/12, drafts) */
  aboard: ['Si guida come quando cammino.', 'Il canale parte a nord del lago e passa sotto il ponte.', 'Per scendere torno qui al pontile e premo A.'],
  /** the first time in the Deep Waters (8/12, drafts) */
  deepWelcome: ['Che acqua scura…', 'Dove si muove qualcosa sotto la superficie posso calare la lenza: A vicino alle bolle.', 'Qui i lanci sono a parte: sei al giorno.'],
  /** sailing into the fog on the sides */
  fog: ['Di là c’è solo nebbia.'],
} as const;

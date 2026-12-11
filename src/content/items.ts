import type { ItemId } from '../core/magic';

/**
 * The things in the Zaino (core/magic.ts `backpack`): name, what they are for, the emoji shown
 * until the drawn icon (`ui/item-<id>`, or `sprite`) exists.
 */
export const ITEMS: Readonly<Record<ItemId, { readonly name: string; readonly icon: string; readonly about: string; readonly sprite?: string }>> = {
  porzione: {
    name: 'Porzione magica',
    icon: '🍲',
    about: 'Un boccone di piatto magico. Mangiata davanti alla fessura viola in cucina ti fa piccola piccola: un ingresso al museo delle formiche.',
  },
  polvere: {
    name: 'Polvere magica',
    icon: '✨',
    about: 'Un pizzico per ogni insetto che prendi. Con 4 pizzichi un piatto diventa magico: si sparge ai fornelli, alla fine della ricetta.',
  },
  // the materials of the Prato Alto (8/12, drafts): the colony's stages ask them (core/colony.ts)
  seed: { name: 'Semi', icon: '🌰', sprite: 'matSeed', about: 'Semi caduti nel Prato Alto. Per la colonia delle formiche, sull’Isola.' },
  dew: { name: 'Gocce di rugiada', icon: '💧', sprite: 'matDew', about: 'Gocce di rugiada grandi come palloni. Per la colonia delle formiche, sull’Isola.' },
  petal: { name: 'Petali', icon: '🌸', sprite: 'matPetal', about: 'Petali morbidi come coperte. Per la colonia delle formiche, sull’Isola.' },
  crumb: { name: 'Briciole', icon: '🍪', sprite: 'matCrumb', about: 'Briciole di biscotto, da chissà quale merenda. Per la colonia delle formiche, sull’Isola.' },
  twig: { name: 'Rametti', icon: '🌿', sprite: 'matTwig', about: 'Rametti dritti e robusti, travi perfette. Per la colonia delle formiche, sull’Isola.' },
  resin: { name: 'Resina', icon: '🍯', sprite: 'matResin', about: 'Resina appiccicosa: tiene insieme tutto. Per la colonia delle formiche, sull’Isola.' },
  // the parts of the boat (core/boat.ts): drawings in furniture/, the Zaino looks there too. BOZZA 8/12
  planks: { name: 'Assi di legno', icon: '🪵', sprite: 'partPlanks', about: 'Bagnate, ma il legno è sano. Per lo scafo della barca.' },
  wax: { name: 'Cera d’api', icon: '🍯', sprite: 'partWax', about: 'Profuma di miele e di spezie. Per chiudere le fessure della barca.' },
  motor: { name: 'Un vecchio motorino', icon: '⚙️', sprite: 'partMotor', about: 'Pieno d’alghe e di ruggine, ma l’elica gira. Per la barca.' },
  hook: { name: 'Un gancio arrugginito', icon: '🪝', sprite: 'partHook', about: 'Di ferro, pesante. Per la gru della barca.' },
  // the Drop and the queen's gift (core/drop.ts, decided 10/12). BOZZA
  goccia: { name: 'Il barattolo della Goccia', icon: '🫙', about: 'Sigillato. Dentro, l’ultima goccia rossa. Da portare alla regina delle formiche, nel Prato Alto.' },
  dono: { name: 'Il dono della regina', icon: '🎁', about: 'Un dono della regina. Dice che un giorno capirai a cosa serve.' },
  biglietto: {
    name: 'Biglietto di pesca',
    icon: '🎫',
    about: '20 lanci in più al lago, il giorno che vuoi. Si usa dal Bestiario, o al lago quando i lanci finiscono.',
  },
  retino: {
    name: 'Biglietto del retino',
    icon: '🦋',
    about: '12 colpi di retino in più al lago, il giorno che vuoi. Si usa al lago quando i colpi finiscono. Lo vende il mercante del weekend.',
  },
  jolly: {
    name: 'Jolly della serie',
    icon: '🛡️',
    about: 'Se un giorno salti i quiz, salva la serie da solo. Se ne tengono al massimo 2.',
  },
};

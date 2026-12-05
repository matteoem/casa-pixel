import type { ItemId } from '../core/magic';

/**
 * The things in the Zaino (core/magic.ts `backpack`): name, what they are for, the emoji shown
 * until the drawn icon (`ui/item-<id>`) exists.
 */
export const ITEMS: Readonly<Record<ItemId, { readonly name: string; readonly icon: string; readonly about: string }>> = {
  porzione: {
    name: 'Porzione magica',
    icon: '🍲',
    about: 'Un boccone di piatto magico. Mangiata davanti alla fessura viola in cucina ti fa piccola piccola: un ingresso al museo delle formiche.',
  },
  polvere: {
    name: 'Polvere magica',
    icon: '✨',
    about: 'Un pizzico per ogni insetto che prendi. Con 3 pizzichi un piatto diventa magico: si sparge ai fornelli, alla fine della ricetta.',
  },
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

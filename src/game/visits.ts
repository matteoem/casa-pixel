import { hasSprite } from '../art/sprites';
import { furnitureDataUrl } from '../art/textures';
import { sfx } from '../audio/sfx';
import { content, line } from '../content/bundle';
import { addChatEntry } from '../core/chat';
import { CONTACTS, type ContactId } from '../core/contacts';
import { schedeToday } from '../core/state';
import { endVisit, FRIEND_GIFTS, friendshipView, giftDue, heartsOf, specialDone, startVisit, takeGift, talkTo, visitDue, welcome } from '../core/visits';
import { itemName } from '../core/catalog';
import { services } from '../services';
import { choose, fade, think } from '../ui/overlays';
import { unbox } from '../ui/unbox';
import { logEvent } from './log';
import { runQuizWithFriend } from './quizFlows';
import { now, store } from './store';

/**
 * The visits, as played: the bell in the afternoon, the guest waiting in the garden, the chats
 * and the special thing to do together, the gifts, the goodbye (or the message when she never
 * opened the door). Names, lines, portraits and walking sprites are in the sealed content: who
 * has no sprite there does not come. All the lines are keys `visita.<who>.*` (drafts below).
 */

/** The walking sprite of a guest (a sheet like hers), from the sealed content. */
export const guestSheet = (who: ContactId): string | undefined => content().guests?.[who]?.sheet;

/** Who can come: whoever has a sprite. In development `?ospite=cugina` lends his to the others. */
export function availableGuests(): ContactId[] {
  return CONTACTS.filter((c) => guestSheet(c) || (import.meta.env.DEV && devGuest() === c && guestSheet('lui')));
}
const devGuest = (): string | null => (import.meta.env.DEV ? new URLSearchParams(window.location.search).get('ospite') : null);
/** The sheet to draw (in development a stand-in: his). */
export const sheetFor = (who: ContactId): string | undefined => guestSheet(who) ?? (import.meta.env.DEV ? guestSheet('lui') : undefined);

/** The name she knows them by. */
export function guestName(who: ContactId): string {
  if (who === 'lui') return line('chat.name', ['Amo ❤️'])[0] ?? 'Amo';
  return content().chats?.[who]?.name ?? (who === 'cugina' ? 'Tua cugina' : 'La tua amica');
}

const HEART = (h: number) => '♥'.repeat(Math.floor(h)) + (h % 1 ? '♡' : '');

/** Their lines, the drafts until he writes them (`visita.<who>.<what>`). */
const DRAFTS: Record<ContactId, Record<string, string[]>> = {
  lui: {
    arrivo: ['Sorpresa! Passavo di qui…', 'Mi fai entrare?'],
    chiacchiera: ['Allora, come va lo studio? Li hai fatti i quiz oggi?'],
    speciale: ['Dai, cuciniamo qualcosa insieme!'],
    specialeFatto: ['Buonissimo. Visto che squadra?'],
    mancata: ['Ero passato a trovarti, ma non c\'eri! La prossima volta ti avviso 😘'],
    grazie: ['Grazie per oggi ❤️'],
    regalo: ['Ah, quasi dimenticavo: ti ho portato una cosa!'],
  },
  cugina: {
    arrivo: ['Sorpresaaa! Sono venuta a trovarti!', 'Mi fai entrare o resto qui fuori?'],
    chiacchiera: ['Ti ricordi quando vivevamo insieme? Quante risate.'],
    speciale: ['Ci facciamo un tè e due chiacchiere sul divano?'],
    specialeFatto: ['Ci voleva proprio.'],
    mancata: ['Ero passata a trovarti ma non c\'eri! Sarà per la prossima 😊'],
    grazie: ['Grazie per oggi, ti voglio bene ❤️'],
    regalo: ['Tieni, questo è per te!'],
  },
  amica: {
    arrivo: ['Ciao! Ero in zona con la macchina e sono passata.'],
    chiacchiera: ['Allora, questa patente? Guarda che ti controllo!'],
    speciale: ['Facciamo tre quiz insieme? Vediamo se sei pronta!'],
    specialeFatto: ['Brava! Così mi piaci.'],
    mancata: ['Sono passata ma non c\'eri! Ti aspetto per i quiz 😉'],
    grazie: ['Grazie della serata!'],
    regalo: ['Ti ho portato un pensierino!'],
  },
};
const say = (who: ContactId, what: string): Promise<void> => {
  const { hud, modals } = services();
  const lines = line(`visita.${who}.${what}`, DRAFTS[who][what] ?? ['…']);
  // the chats: one of the list each time (the other keys are said whole)
  const said = what === 'chiacchiera' ? [lines[Math.floor(Math.random() * lines.length)] ?? '…'] : lines;
  return think(hud, modals, said, content().portraits?.[`${who}-normale`]);
};
const SPECIAL: Record<ContactId, string> = { lui: 'Cuciniamo insieme?', cugina: 'Un tè sul divano?', amica: 'Tre quiz insieme!' };

/** The afternoon: if someone is due today, the bell rings. */
export async function maybeVisit(): Promise<void> {
  const s = store.state;
  // in development ?ospite=… rings at any time of the game day
  if (!s.tutorialDone || s.visit || (s.calendar.phase !== 'pomeriggio' && !devGuest())) return;
  const forced = devGuest() as ContactId | null;
  // development: ?ospite comes even if someone already came today (to try it again and again)
  const guest = forced && CONTACTS.includes(forced) ? forced : visitDue(s, availableGuests());
  if (!guest || !sheetFor(guest)) return;
  store.set(startVisit(s, guest));
  logEvent('visit', `arrive ${guest}`);
  // development: ?dentro = already in the house; ?salta = she does not open (the message in chat)
  const q = import.meta.env.DEV ? new URLSearchParams(window.location.search) : null;
  if (q?.has('dentro')) {
    store.set({ ...store.state, visit: { ...store.state.visit!, stage: 'inside' } });
    return;
  }
  if (q?.has('salta')) return finishVisit();
  sfx.doorbell();
  const { hud, modals, toast } = services();
  toast('Din don!');
  await think(hud, modals, line('visita.campanello', ['Suonano alla porta!', 'Chi sarà? Vado in giardino a vedere.']), content().portraits?.['lei-contenta']);
}

/** The visit ends: their message in the chat (thanks, or "you were not in"). */
function finishVisit(): void {
  const v = store.state.visit;
  if (!v) return;
  const r = endVisit(store.state, now());
  const what = r.missed ? 'mancata' : 'grazie';
  const text = line(`visita.${v.guest}.${what}`, DRAFTS[v.guest][what] ?? [])[0];
  store.set(text ? addChatEntry(r.state, `visita-${v.day}`, text, now(), v.guest) : r.state);
  logEvent('visit', `${r.missed ? 'missed' : 'left'} ${v.guest}`);
}

/** The day moves on: a guest never let in goes away in the evening, and everyone leaves at night. */
export function watchVisits(): void {
  // development: ?via sends today's guest away at once (their goodbye in the chat)
  if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('via') && store.state.visit) queueMicrotask(finishVisit);
  store.subscribe((s) => {
    const v = s.visit;
    if (!v) return;
    const gone = s.calendar.day !== v.day || (v.stage === 'door' && s.calendar.phase === 'sera');
    if (gone) queueMicrotask(finishVisit);
  });
}

/** After a chat or the special thing: the hearts, and the gift when a heart is full. */
async function afterGain(who: ContactId, before: number): Promise<void> {
  const { hud, modals, toast } = services();
  const h = heartsOf(store.state, who);
  if (h > before) {
    sfx.sparkle();
    toast(`${guestName(who)} ${HEART(h)}`);
  } else if (schedeToday(store.state, now()) === 0) {
    // the points wait for today's scheda: say it every time, and the first time explain it
    const wait = friendshipView(store.state, who, now()).pending;
    if (wait) toast(`♡ +${wait} in attesa della scheda di oggi`);
    if (!store.state.tipsSeen.includes('cuori-scheda')) {
      store.set({ ...store.state, tipsSeen: [...store.state.tipsSeen, 'cuori-scheda'] });
      await think(hud, modals, ['I cuori crescono quando registro la scheda di oggi.', 'Quello che faccio prima resta in attesa: appena la registro, arriva tutto.']);
    }
  }
  // their gift, once its drawing exists (until then it waits for the next visit)
  const next = FRIEND_GIFTS[who][store.state.friends[who]?.gifts ?? 0];
  if (giftDue(store.state, who) && next && hasSprite('furniture', next.slice(4))) {
    await say(who, 'regalo');
    const r = takeGift(store.state, who);
    if (!r) return;
    store.set(r.state);
    logEvent('visit', `gift ${who}`);
    await unbox(hud, modals, { name: itemName(r.sprite), image: furnitureDataUrl(r.sprite), note: `Un regalo di ${guestName(who)}! Nello zaino: lo posi da Arreda.` });
  }
}

/** She meets the guest (A in front of them): at the door, the welcome; inside, what to do. */
export async function meetGuest(): Promise<void> {
  const v = store.state.visit;
  if (!v) return;
  const who = v.guest;
  const before = heartsOf(store.state, who);
  if (v.stage === 'door') {
    await say(who, 'arrivo');
    store.set(welcome(store.state, now()));
    logEvent('visit', `welcome ${who}`);
    sfx.door();
    // the very first visit: how it works (once, whoever comes first)
    if (!store.state.tipsSeen.includes('visite')) {
      store.set({ ...store.state, tipsSeen: [...store.state.tipsSeen, 'visite'] });
      const { hud: h2, modals: m2 } = services();
      await think(
        h2,
        m2,
        line(`visita.${who}.primaVolta`, [
          'Da adesso passo a trovarti ogni tanto!',
          'Più tempo passiamo insieme, più crescono i cuori ♥: e a ogni cuore pieno ti porto un regalo.',
          'Nella Rubrica, sul telefono, vedi a che punto siamo.',
          'E scrivimi o chiamami quando vuoi: nei Messaggi adesso ci siamo tutti.',
        ]),
        content().portraits?.[`${who}-normale`],
      );
    }
    return afterGain(who, before);
  }
  const opts = ['Chiacchiera', ...(v.special ? [] : [SPECIAL[who]]), 'Niente'];
  const { hud, modals } = services();
  const pick = await choose(hud, modals, `${guestName(who)} ${HEART(before) || '♡'}`, opts);
  const what = pick === null ? 'Niente' : opts[pick];
  if (what === 'Chiacchiera') {
    await say(who, 'chiacchiera');
    store.set(talkTo(store.state, now()));
  } else if (what === SPECIAL[who]) {
    await say(who, 'speciale');
    if (who === 'amica') {
      const errors = await runQuizWithFriend(guestName(who));
      if (errors === null) return;
    } else await fade(hud, who === 'lui' ? 'ai fornelli insieme, tra un assaggio e una risata…' : 'tè caldo e chiacchiere sul divano…', 1600);
    store.set(specialDone(store.state, now()));
    logEvent('visit', `special ${who}`);
    await say(who, 'specialeFatto');
  } else return;
  await afterGain(who, before);
}

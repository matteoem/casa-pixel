import { GAME_TITLE } from './title';
import { backupStatus, remoteGames } from '../game/cloudSync';
import { MIRROR_SLOT, switchSlot } from '../game/store';
import { browserStore, copiesOf, deleteSlot, restoreCopy, saveSlot, setActiveSlot, slotSummaries, SLOTS, type Slot, type SlotSummary } from '../core/saves';
import type { GameState } from '../core/state';
import { levelForXp } from '../core/economy';
import { h } from './modal';

/**
 * The start screen, like a video game: three slots, "Continua" on the one being played, a new
 * game on an empty one, "Recupera una partita" (daily copies on the phone, games kept online),
 * and a line that says whether her progress is safe. Choosing another slot restarts the game on
 * it. Self-contained DOM (it runs before the rest of the UI): touch, arrows, A/Enter, B.
 */
export function chooseSlot(root: HTMLElement, current: Slot): Promise<void> {
  return new Promise((resolve) => {
    const kv = browserStore();
    const veil = h('div', 'veil veil-solid slots-veil');
    root.append(veil);
    let buttons: HTMLButtonElement[] = [];
    let sel = 0;
    let onBack: (() => void) | null = null;

    const focus = () => buttons.forEach((b, i) => b.classList.toggle('selected', i === sel));
    const onKey = (e: KeyboardEvent) => {
      const k = e.key;
      if (['ArrowUp', 'ArrowLeft'].includes(k)) sel = (sel + buttons.length - 1) % buttons.length;
      else if (['ArrowDown', 'ArrowRight'].includes(k)) sel = (sel + 1) % buttons.length;
      else if (k === 'Enter' || k === 'z' || k === 'Z') buttons[sel]?.click();
      else if ((k === 'x' || k === 'X') && onBack) onBack();
      else return;
      e.preventDefault();
      e.stopPropagation();
      focus();
    };
    window.addEventListener('keydown', onKey, true);
    const close = () => {
      window.removeEventListener('keydown', onKey, true);
      veil.remove();
      resolve();
    };

    const button = (cls: string, children: (HTMLElement | string)[], fn: () => void): HTMLButtonElement => {
      const b = h('button', cls, undefined, children.map((c) => (typeof c === 'string' ? h('span', '', c) : c))) as HTMLButtonElement;
      b.onclick = fn;
      buttons.push(b);
      return b;
    };
    // the body is built inside, so its buttons are the ones the arrows move between
    const page = (title: string, build: () => HTMLElement[], back: (() => void) | null) => {
      buttons = [];
      onBack = back;
      veil.replaceChildren(h('div', 'panel slots', undefined, [h('div', 'slots-title', title), ...build()]));
      sel = Math.max(0, buttons.findIndex((b) => b.classList.contains('current')));
      focus();
    };
    const lastPlayed = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' }) : '');

    const ask = (question: string, yes: string, then: () => void, back: () => void) =>
      page(question, () => [button('slot-action danger', [yes], then), button('slot-action', ['No, torna indietro'], back)], back);

    const status = () => {
      const st = backupStatus();
      if (!st.on) return h('div', 'slots-safe warn', '⚠ I progressi sono solo su questo telefono');
      if (st.result === 'ok' && st.last) return h('div', 'slots-safe', `✓ I tuoi progressi sono al sicuro · salvati online: ${new Date(st.last).toLocaleString('it-IT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}`);
      return h('div', 'slots-safe', '✓ Salvataggio online attivo');
    };

    const home = () => {
      page(GAME_TITLE, () => [h('div', 'slots-list', undefined, slotSummaries(kv).map((s) => card(s))), status(), button('slot-action', ['↺ Recupera una partita'], () => void recover())], null);
    };

    const card = (s: SlotSummary): HTMLElement => {
      const playing = s.slot === current;
      // dev: the mirror is never "empty", her copy is fetched when the slot starts
      const mirror = import.meta.env.DEV && s.slot === MIRROR_SLOT;
      const main = button(`slot-card${playing ? ' current' : ''}${s.empty && !mirror ? ' empty' : ''}`, s.empty && !mirror
        ? [h('div', 'slot-name', `Slot ${s.slot}`), h('div', 'slot-info', 'Vuoto · Nuova partita')]
        : mirror
          ? [
              h('div', 'slot-name', `${playing ? '▶ ' : ''}🔍 Specchio di ${s.name ?? 'lei'}`),
              h('div', 'slot-info', 'Sola lettura: a ogni avvio riparte dalla sua ultima copia online'),
              h('div', 'slot-when', playing ? 'Continua' : 'Gioca come lei'),
            ]
        : [
            h('div', 'slot-name', `${playing ? '▶ ' : ''}${s.name ?? 'Partita'} `),
            h('div', 'slot-info', s.level ? `Livello ${s.level} · Giorno ${s.day}` : 'Non si legge: si recupera da una copia'),
            h('div', 'slot-when', playing ? 'Continua' : `Ultima volta: ${lastPlayed(s.lastPlayed)}`),
          ], () => {
        if (playing) return close();
        if (s.empty && !mirror) return ask(`Iniziare una nuova partita nello slot ${s.slot}?`, 'Sì, nuova partita', () => switchSlot(s.slot), home);
        switchSlot(s.slot);
      });
      const del = s.empty
        ? null
        : button('slot-del', ['🗑'], () =>
            ask(`Cancellare lo slot ${s.slot}${s.name ? ` (${s.name})` : ''}?`, 'Sì, cancellalo', () =>
              ask('Sicura? Non si può annullare.', 'Sì, sono sicura', () => {
                deleteSlot(kv, s.slot);
                if (playing) switchSlot(s.slot);
                else home();
              }, home), home),
          );
      return h('div', 'slot-row', undefined, del ? [main, del] : [main]);
    };

    /** Daily copies on this phone, then the games kept online. */
    const recover = async () => {
      const local = SLOTS.flatMap((n) => copiesOf(kv, n));
      const on = backupStatus().on;
      const wait = h('div', 'slot-info', on ? 'Cerco le partite salvate online…' : local.length ? '' : 'Nessuna copia su questo telefono, e il salvataggio online è spento.');
      page('Recupera una partita', () => {
        const rows = local.map((c) =>
          button('slot-card', [h('div', 'slot-name', `${c.name ?? 'Partita'} · slot ${c.slot}`), h('div', 'slot-info', `Copia del ${c.date} · Livello ${levelForXp(c.xp)}`)], () =>
            pickTarget((to) => restoreCopy(kv, c.key, to, new Date())),
          ),
        );
        return [h('div', 'slots-list', undefined, [...rows, wait]), button('slot-action', ['Indietro'], home)];
      }, home);
      if (!on) return;
      const online = await remoteGames();
      wait.remove();
      const list = veil.querySelector('.slots-list');
      for (const g of online) {
        const b = button('slot-card', [h('div', 'slot-name', `${g.state.playerName ?? 'Partita'} · online`), h('div', 'slot-info', `Livello ${levelForXp(g.state.xp)} · Giorno ${g.state.calendar.day} · ${g.device}`)], () =>
          pickTarget((to) => saveSlot(kv, to, g.state as GameState, new Date())),
        );
        list?.append(b);
      }
      if (!online.length && !local.length) list?.append(h('div', 'slot-info', 'Nessuna copia da recuperare.'));
      focus();
    };

    /** Where to put a recovered game: an empty slot if there is one; a full one only after asking. */
    const pickTarget = (write: (to: Slot) => void) => {
      const go = (to: Slot) => {
        write(to);
        setActiveSlot(kv, to);
        window.location.reload();
      };
      page('In quale slot la metto?', () => [
        h('div', 'slots-list', undefined, slotSummaries(kv).map((s) =>
          button('slot-card', [h('div', 'slot-name', `Slot ${s.slot}`), h('div', 'slot-info', s.empty ? 'Vuoto' : `${s.name ?? 'Partita'} · Livello ${s.level ?? '?'} (verrà sostituita)`)], () =>
            s.empty ? go(s.slot) : ask(`Sostituire la partita nello slot ${s.slot}?`, 'Sì, sostituiscila', () => go(s.slot), home),
          ),
        )),
        button('slot-action', ['Indietro'], home),
      ], home);
    };

    home();
    // a phone with no games yet (new phone, cleared data) but games kept online: ask, never restore by itself
    if (backupStatus().on && slotSummaries(kv).every((x) => x.empty)) {
      void remoteGames().then((online) => {
        const best = online[0];
        if (!best || !veil.isConnected) return;
        ask(
          online.length === 1
            ? `Ho trovato una partita salvata online (Livello ${levelForXp(best.state.xp)}, giorno ${best.state.calendar.day}). La riprendo?`
            : `Ho trovato ${online.length} partite salvate online. Vuoi riprenderne una?`,
          online.length === 1 ? 'Sì, riprendila' : 'Sì, fammele vedere',
          () => {
            if (online.length > 1) return void recover();
            // every slot is empty: it goes in slot 1
            saveSlot(kv, 1, best.state as GameState, new Date());
            setActiveSlot(kv, 1);
            window.location.reload();
          },
          home,
        );
      });
    }
  });
}

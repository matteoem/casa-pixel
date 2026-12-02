import { content, line } from '../content/bundle';
import { addChatEntry } from '../core/chat';
import { sfx } from '../audio/sfx';
import { services } from '../services';
import { now, store } from './store';

/**
 * A message from him that reacts to what she just did (a scheda, a new level, a new recipe).
 * Texts are his, in the encrypted bundle as lines 'chat.<topic>' (variants 'chat.<topic>#2'…);
 * the fallbacks here are neutral placeholders. One per topic per real day.
 */
const FALLBACK: Record<string, string> = {
  scheda: 'Ho visto la scheda! Brava ❤️',
  livello: 'Livello {n}! Continua così ❤️',
  ricetta: 'Ricetta nuova ({ricetta})? Voglio assaggiare!',
  // the song of the 30 days in a row
  canzone: 'Una sorpresa per te 🎶',
};

export function chatAbout(topic: string, vars: Record<string, string | number> = {}): void {
  const lines = content().lines ?? {};
  const keys = Object.keys(lines).filter((k) => k === `chat.${topic}` || k.startsWith(`chat.${topic}#`));
  const key = keys[Math.floor(Math.random() * keys.length)] ?? `chat.${topic}`;
  const text = line(key, [FALLBACK[topic] ?? ''], vars).join(' ');
  if (!text) return;
  const before = store.state.chatLog.length;
  store.set(addChatEntry(store.state, topic, text, now()));
  if (store.state.chatLog.length > before) {
    const who = line('chat.name', ['Amo ❤️'])[0];
    window.setTimeout(() => {
      sfx.notify();
      services().toast(`💬 Nuovo messaggio da ${who}`);
    }, 1500);
  }
}

import { furnitureDataUrl } from '../art/textures';
import { spriteUrl } from '../art/sprites';
import { sfx } from '../audio/sfx';
import { MERCHANT_LINES, MERCHANT_NAME } from '../content/merchant';
import { buyWare, merchantHere, merchantWares, missedAdvent, type Ware } from '../core/merchant';
import { services } from '../services';
import { merchantShop, wareLabel } from '../ui/merchantScreen';
import { choose, think } from '../ui/overlays';
import { giftUrl } from '../ui/phone';
import { ornamentImage, ornamentName, rarityLabel } from '../ui/treeScreen';
import { unbox } from '../ui/unbox';
import { logEvent } from './log';
import { lessMotionNow } from './motion';
import { now, store } from './store';
import { DEV_TOOLS } from '../devTools';

/** Is he in the garden now? The real weekend; dev: ?mercante brings him any day. */
export function merchantInGarden(): boolean {
  const dev = DEV_TOOLS && new URLSearchParams(window.location.search).has('mercante');
  return dev || merchantHere(now());
}

/** The day to use for his wares: today, or (dev ?mercante on a weekday) the coming Saturday. */
function shopDay(): Date {
  const t = now();
  if (merchantHere(t)) return t;
  const d = new Date(t.getTime());
  while (!merchantHere(d)) d.setDate(d.getDate() + 1);
  d.setHours(12);
  return d;
}

const say = (lines: readonly string[]) => think(services().hud, services().modals, lines, undefined, { name: MERCHANT_NAME, kind: 'npc' });

/** A in front of him: a word, then his stall, until she says goodbye. */
export async function talkToMerchant(): Promise<void> {
  const { hud, modals } = services();
  logEvent('merchant', 'talk');
  await say(MERCHANT_LINES.hello);
  if (missedAdvent(store.state, shopDay()).length) await say(MERCHANT_LINES.recovered);
  let last = 0;
  let pose: 'wave' | 'gift' | undefined = 'wave';
  let coinsBefore: number | undefined;
  for (;;) {
    const day = shopDay();
    const wares = merchantWares(store.state, day);
    const sel = await merchantShop(hud, modals, wares, store.state.coins, { start: last, pose, coinsBefore, calm: lessMotionNow() });
    const w = sel === null ? null : wares[sel];
    if (sel === null || !w) break;
    last = sel;
    const before = store.state.coins;
    const bought = await buy(w, day);
    pose = bought ? 'gift' : undefined;
    coinsBefore = bought ? before : undefined;
  }
  await say(MERCHANT_LINES.bye);
}

/** True when she bought it. */
async function buy(w: Ware, day: Date): Promise<boolean> {
  const { hud, modals } = services();
  if ((w.kind === 'fishTicket' || w.kind === 'netTicket') && w.left <= 0) {
    sfx.cancel();
    await say(['Per questo weekend li ho finiti.', 'Torno sabato prossimo con altri!']);
    return false;
  }
  if (store.state.coins < w.price) {
    sfx.cancel();
    await say(MERCHANT_LINES.poor);
    return false;
  }
  // a question first: a coin spent is a quiz answered, never by an A too many
  const ok = await choose(hud, modals, `${wareLabel(w)} per ${w.price} monetine?`, ['Sì, lo compro', 'No']);
  if (ok !== 0) return false;
  const r = buyWare(store.state, day, w);
  if (!r) return false;
  store.set(r.state);
  sfx.purchase();
  logEvent('merchant', 'day' in w ? `${w.kind} ${w.day}` : w.kind);
  if (w.kind === 'fishTicket') {
    await think(hud, modals, ['Un biglietto di pesca!', 'Al lago, quando i lanci finiscono, ti dà 20 lanci in più.']);
  } else if (w.kind === 'netTicket') {
    await think(hud, modals, ['Un biglietto del retino!', 'Al lago, quando i colpi finiscono, ti dà 12 colpi di retino in più.']);
  } else if (w.kind === 'adventBox' && r.item) {
    const big = w.day === 24;
    if (r.item.sprite) {
      await unbox(hud, modals, { name: r.item.name, image: furnitureDataUrl(r.item.sprite), note: `Casella ${w.day}, ritrovata! Nello zaino: lo posi da Arreda.`, box: { closed: giftUrl('small'), open: giftUrl('small', true) } });
    } else if (r.item.book) {
      await unbox(hud, modals, { name: r.item.name, image: spriteUrl('ui', `book-${r.item.book}`), note: 'Casella 24, ritrovata! Quattro ricette nuove nel Ricettario.', box: { closed: giftUrl(big ? 'big' : 'small'), open: giftUrl(big ? 'big' : 'small', true) } });
    }
  } else if (w.kind === 'adventStar' && r.ornament) {
    await unbox(hud, modals, { name: ornamentName(r.ornament), image: ornamentImage(r.ornament), note: `${rarityLabel(r.ornament)} · La stellina del ${w.day}, ritrovata! Nella scatola dell'albero.`, box: { closed: giftUrl('medium'), open: giftUrl('medium', true) }, aura: r.ornament.rarity });
  }
  return true;
}

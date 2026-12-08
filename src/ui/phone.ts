import { bestiaryView } from '../core/bestiary';
import { deepOpen } from '../core/deep';
import { DEEP_SPECIES } from '../content/fish';
import { fishImage } from '../game/fishing';
import { insectView } from '../core/insects';
import { sizeText, TINY_INSECTS } from '../content/insects';
import { insectImage } from '../game/insects';
import { openBook } from './bookViewer';
import { booksView, castsLeft, lakeOpen, TICKET_CASTS, useFishTicket } from '../core/books';
import { services } from '../services';
import { logEvent, logText } from '../game/log';
import HAND_URL from '../assets/title/hand.png';
import { meets, requirementFor, requirementText, type Requirement } from '../core/gating';
import { TROPHIES, trophyProgress } from '../core/trophies';
import { claimStreakReward, streakOf, type StreakGift } from '../core/streak';
import { backpack } from '../core/magic';
import { ITEMS } from '../content/items';
import { markStampSeen, toCollect } from '../core/collect';
import { firstReadyPrizeDay, monthView, type CalendarCell } from '../core/streakCalendar';
import { hasSprite } from '../art/sprites';
import { content, line, unlock } from '../content/bundle';
import { levelForXp, PASS_MAX_ERRORS, progressInLevel } from '../core/economy';
import { schedeToday, type GameState } from '../core/state';
import { creditQuest, questStatus } from '../core/quests';
import { backupNow, backupStatus, device, hasManualToken, renameDevice, setCloudToken } from '../game/cloudSync';
import { gameNow, now, store } from '../game/store';
import { sfx } from '../audio/sfx';
import { emit } from '../game/signals';
import { buy, posterWhere } from '../core/shop';
import { toBackpack } from '../core/home';
import { music } from '../audio/music';
import { onSale, PLACES } from '../core/placeMusic';
import { audioSettings, saveAudioSettings } from '../audio/settings';
import { lessMotionNow, setLessMotion } from '../game/motion';
import { statsView } from '../core/stats';
import { answerChatQuiz, assignChatQuestion, chatQuizzesDue, pickChoice } from '../core/chat';
import { callHim } from '../core/calendar';
import { chatAbout } from '../game/chat';
import { nextLockedRecipe, KIT_FULL_AT } from '../core/pantry';
import { unlockedRecipes } from '../core/cooking';
import { imageSrc } from '../quiz/bank';
import { dayKey } from '../core/time';
import { spriteUrl } from '../art/sprites';
import { missingFor } from '../core/pantry';
import { isUnlocked } from '../core/unlocks';
import { DELIVERY_NAME, ingredientNames, payOrder, QUIZ_PER_ORDER } from '../game/delivery';
import { tipOnce } from '../game/tips';
import { cookLevelFor, cookXpForLevel } from '../core/cooking';
import { ALL_RECIPES, INGREDIENTS, RECIPE_BOOK } from '../content/cookbook';
import { runPracticeFlow } from '../game/quizFlows';
import { loadBank } from '../quiz/bank';
import { h, type MenuKey, type Modal, type ModalStack } from './modal';
import { buyFurniture, buyTint, FURNITURE_SHOP, itemName, ownedTints, seenNewPieces, tintGroup, TINT_PRICE } from '../core/catalog';
import { homeOf, resetRoom } from '../core/home';
import { ROOMS } from '../world/rooms';
import { furnitureDataUrl } from '../art/textures';
import { TINTABLE, TINTS, type TintId } from '../art/tints';
import type { FurnitureKey, PieceSprite } from '../art/furniture';
import { arrange, currentRoom } from '../game/arrange';
import { ADVENT, adventToday, adventView, openAdvent, quizzesOn } from '../core/advent';
import { QUIZ_GOAL } from '../core/state';
import { askPassphrase, choose, think, viewImage } from './overlays';
import { unbox } from './unbox';
import { markThreadRead, threadsView, type ContactId, type Thread } from '../core/contacts';
import { callFriend, chatReply, friendshipView, heartsOf } from '../core/visits';
import type { MessagePool } from '../core/messages';
import { missedAdvent, recoveredBox } from '../core/merchant';
import { claimSpecial, claimTree, ornamentOf, specialOn, specialsView, TREE_SPRITE, type SpecialsView } from '../core/ornaments';
import { ornamentEl, ornamentImage, ornamentName, photoIds, rarityLabel, showMemory } from './treeScreen';

/**
 * The in-game phone is the game menu: Start opens it. Apps: reminders (today's quests),
 * messages (his chat), gallery (unlocked photos), profile (level, XP, schede).
 */
type AppId = 'calendario' | 'promemoria' | 'messaggi' | 'galleria' | 'negozio' | 'arreda' | 'zaino' | 'avvento' | 'trofei' | 'cartelli' | 'statistiche' | 'ricettario' | 'bestiario' | 'delivery' | 'chiama' | 'rubrica' | 'profilo' | 'impostazioni';

/** the collections of the Bestiario: the lake's fish, the deep ones (8/12), the insects */
type BestiaryTab = 'pesci' | 'abissi' | 'insetti' | 'minuscoli';
/** a creature of the Bestiario, fish or insect */
type BestiaryEntry = {
  readonly id: string;
  readonly name: string;
  readonly kind: 'comune' | 'noncomune' | 'raro' | 'leggendario';
  readonly number: number;
  readonly caught: number;
  readonly record: number | null;
  readonly firstDay: string | null;
  readonly note: string;
  readonly hint: string;
  readonly image: string;
  /** 'Pescato' or 'Preso' */
  readonly verb: string;
};
type ShopTab = 'poster' | 'musica' | 'mobili' | 'tinte' | 'miei';
const SHOP_TABS: readonly ShopTab[] = ['poster', 'musica', 'mobili', 'tinte', 'miei'];
const SHOP_TAB_LABEL: Record<ShopTab, string> = { poster: 'Poster', musica: 'Musica', mobili: 'Mobili', tinte: 'Tinte', miei: 'I miei poster' };

const APPS: { id: AppId; label: string; icon: string; color: string }[] = [
  // what to do today, then the house, then the rest
  { id: 'promemoria', label: 'Promemoria', icon: '📝', color: '#e3ae3d' },
  { id: 'calendario', label: 'Calendario', icon: '📅', color: '#d06a6a' },
  { id: 'delivery', label: 'Patentino Delivery', icon: '🛵', color: '#d8924f' },
  { id: 'cartelli', label: 'Allenamento', icon: '🚸', color: '#c8282a' },
  { id: 'messaggi', label: 'Messaggi', icon: '💬', color: '#4f8a63' },
  { id: 'rubrica', label: 'Rubrica', icon: '📒', color: '#c0577a' },
  { id: 'ricettario', label: 'Ricettario', icon: '📖', color: '#b86f50' },
  { id: 'bestiario', label: 'Bestiario', icon: '🐟', color: '#3f8c8a' },
  { id: 'negozio', label: 'Negozio', icon: '🛍️', color: '#b55088' },
  { id: 'arreda', label: 'Arreda', icon: '🛋️', color: '#7a5a8c' },
  { id: 'zaino', label: 'Zaino', icon: '🎒', color: '#8c6a3f' },
  { id: 'trofei', label: 'Trofei', icon: '🏆', color: '#6a4fa3' },
  { id: 'galleria', label: 'Galleria', icon: '🖼️', color: '#5b83bf' },
  { id: 'statistiche', label: 'Statistiche', icon: '📊', color: '#3f7f8c' },
  { id: 'profilo', label: 'Profilo', icon: '⭐', color: '#b4473f' },
  { id: 'avvento', label: 'Avvento', icon: '🎄', color: '#b4473f' },
  { id: 'impostazioni', label: 'Impostazioni', icon: '⚙️', color: '#5a6988' },
];

/** Apps that appear only once unlocked (the others are there from the start). */
const GATED: Partial<Record<AppId, string>> = {
  ricettario: 'ricettario',
  bestiario: 'bestiario',
  delivery: 'delivery',
  cartelli: 'allenamento',
  statistiche: 'statistiche',
  negozio: 'negozio',
  arreda: 'arreda',
};
/** The pixel-art icon of an app (from the generated sheet), or its emoji if there is none. */
/** The picture of a finished dish (generated sprite). */
function dishPic(recipeId: string): HTMLElement {
  return Object.assign(h('img', 'recipe-pic'), { src: spriteUrl('dishes', recipeId), alt: '' });
}

function appIcon(app: { id: AppId; icon: string }): HTMLElement {
  const url = spriteUrl('ui', app.id === 'chiama' ? 'heart' : `app-${app.id}`);
  if (!url) return h('span', 'app-icon', app.icon);
  return h('span', 'app-icon sprite', undefined, [Object.assign(h('img', ''), { src: url, alt: '' })]);
}
/** The advent calendar is on the phone in December and until Epiphany. */
function christmasTime(): boolean {
  const d = now();
  // after Epiphany too while a photo for the tree is still to come
  return d.getMonth() === 11 || (d.getMonth() === 0 && d.getDate() <= 6) || specialsView(store.state, d, photoIds()).leftover !== 'none';
}
/** The year of this season's December (in January: last year's). */
function seasonYear(): string {
  const k = dayKey(now());
  return k.slice(5, 7) === '01' ? String(Number(k.slice(0, 4)) - 1) : k.slice(0, 4);
}
/** The bar of a friendship: the points in this half heart, then (striped) the ones waiting for today's scheda. */
function friendBar(v: { into: number; of: number; pending: number }, size = ''): HTMLElement {
  const pct = (n: number) => `${Math.round(Math.min(1, n / v.of) * 100)}%`;
  const fill = h('span', 'friend-fill');
  fill.style.width = pct(v.into);
  const wait = h('span', 'friend-wait');
  wait.style.left = pct(v.into);
  wait.style.width = pct(Math.min(v.pending, v.of - v.into));
  return h('span', `friend-bar${size ? ` ${size}` : ''}`, undefined, [fill, wait]);
}

/** Hearts as she sees them: ♥ full, ♡ half (0 to 3). */
const heartsText = (h: number): string => '♥'.repeat(Math.floor(h)) + (h % 1 ? '♡' : '');
/** The things of the advent app (its box, the tree, the star): collected there, not on the Calendar. */
const ADVENT_KINDS: readonly string[] = ['advent', 'tree', 'special'];
/** A gift box: the drawn ones (small: advent, medium: streak, big: 30 days) or the parcel. */
export function giftUrl(size: 'small' | 'medium' | 'big', open = false): string {
  const name = { small: 'giftSmall', medium: 'giftMedium', big: 'giftBig' }[size] + (open ? 'Open' : '');
  return furnitureDataUrl((hasSprite('furniture', name) ? `gen:${name}` : open ? 'gen:parcelOpen' : 'gen:parcelClosed') as PieceSprite);
}

/** The red stamp on what she collected: "Preso!". `fresh` drops it in with a thud. */
function stampMark(fresh = false, text = 'Preso!'): HTMLElement {
  const img = hasSprite('furniture', 'stamp') ? [Object.assign(h('img', 'stamp-ink'), { src: furnitureDataUrl('gen:stamp' as PieceSprite), alt: '' })] : [];
  return h('span', `stamp-mark${fresh ? ' fresh' : ''}${text !== 'Preso!' ? ' stamp-other' : ''}`, undefined, [...img, h('span', 'stamp-text', text)]);
}

/** columns of the trophy grid (the arrows move on it) */
const TROPHY_COLS = 5;
const BESTIARY_COLS = 8;

/** true while a gift is opening: taps and keys wait (the show is not skipped) */
let unwrapping = false;

/** Opens a gift on screen: the box opens, the stamp comes down. */
function unwrap(cell: HTMLElement, openSrc: string | null): Promise<void> {
  unwrapping = true;
  const pic = cell.querySelector<HTMLImageElement>('img');
  if (pic && openSrc) pic.src = openSrc;
  cell.classList.remove('ready');
  cell.classList.add('unwrapping');
  sfx.open();
  return new Promise((resolve) =>
    window.setTimeout(() => {
      cell.append(stampMark(true));
      sfx.confirm();
      window.setTimeout(() => {
        unwrapping = false;
        resolve();
      }, 650);
    }, 450),
  );
}

/** The Zaino shows up with the first thing to put in it (and stays once she has caught an insect). */
const zainoOn = (): boolean => Object.keys(store.state.bestiary.insects).length > 0 || backpack(store.state, 0).length > 0;

const visibleApps = () =>
  APPS.filter((a) =>
    a.id === 'avvento' ? christmasTime() : a.id === 'zaino' ? zainoOn() : !GATED[a.id] || isUnlocked(store.state, GATED[a.id] as string),
  );

/**
 * Shop order: what she can buy now first, then what is still locked (the closest first), and
 * what is already hers at the end. Stable: the catalogue order stays inside each group.
 */
function byAvailability<T>(items: readonly T[], req: (t: T) => Requirement | null, owned: (t: T) => boolean): T[] {
  const rank = (t: T): number => {
    if (owned(t)) return 1e6;
    const r = req(t);
    return meets(store.state, r) ? 0 : 1 + (r?.level ?? 0) * 1000 + (r?.quizzes ?? 0);
  };
  return items.map((t, i) => ({ t, i, r: rank(t) })).sort((a, b) => a.r - b.r || a.i - b.i).map((x) => x.t);
}

/** Columns of the home screen (the phone is held sideways). */
const HOME_COLS = 6;
/** The phone turns in her hand once per session, then it just pops up. */
let turnedThisSession = false;

export class Phone implements Modal {
  private veil: HTMLElement | null = null;
  private screen!: HTMLElement;
  private view: AppId | 'home' | 'foto' = 'home';
  private sel = 0;
  private items: HTMLElement[] = [];
  private photoIndex = 0;
  private homeSel = 0;

  constructor(
    private readonly hud: HTMLElement,
    private readonly modals: ModalStack,
  ) {}

  get isOpen(): boolean {
    return this.veil !== null;
  }

  open(): void {
    if (this.veil) return;
    this.screen = h('div', 'phone-screen');
    const close = h('button', 'phone-close', '✕');
    close.onclick = () => this.close();
    const body = h('div', 'phone', undefined, [h('div', 'phone-notch'), this.screen, close]);
    this.veil = h('div', 'veil veil-phone', undefined, [body]);
    this.hud.append(this.veil);
    this.modals.push(this);
    sfx.open();
    emit('phoneOpened');
    this.go('home');
    if (!turnedThisSession) {
      turnedThisSession = true;
      this.turnInHand(body);
    }
  }

  /**
   * The first time in a session it turns in her hand like a real phone: the frame starts upright
   * and really tilts by 90 degrees, with her hand on it; the screen turns the other way at the
   * same time, so it always stays upright, and its icons glide from three columns to five.
   * Once it is sideways the hand lets go.
   */
  private turnInHand(body: HTMLElement): void {
    const veil = this.veil;
    if (!veil) return;
    const screen = this.screen;
    const px = (n: number) => `${n}px`;
    const cs = getComputedStyle(body);
    const padL = parseFloat(cs.paddingLeft);
    const padT = parseFloat(cs.paddingTop);
    // sideways, as it will end: sizes and where the icons go
    const W = body.offsetWidth;
    const H = body.offsetHeight;
    const Wc = screen.offsetWidth;
    const Hc = screen.offsetHeight;
    const tiles = [...screen.querySelectorAll<HTMLElement>('.app-tile')];
    const at = (t: HTMLElement) => ({ left: t.offsetLeft, top: t.offsetTop, width: t.offsetWidth, height: t.offsetHeight });
    screen.style.position = 'absolute';
    Object.assign(screen.style, { left: px(padL), top: px(padT), width: px(Wc), height: px(Hc) });
    const last = tiles.map(at);
    // upright: the screen turned back by 90 degrees and laid out for portrait (three columns)
    body.classList.add('phone-upright-content');
    Object.assign(screen.style, { width: px(Hc), height: px(Wc), left: px(padL + (Wc - Hc) / 2), top: px(padT + (Hc - Wc) / 2), transform: 'rotate(-90deg)' });
    const first = tiles.map(at);
    tiles.forEach((t, i) => {
      const f = first[i]!;
      Object.assign(t.style, { position: 'absolute', margin: '0', left: px(f.left), top: px(f.top), width: px(f.width), height: px(f.height) });
    });
    // the frame and her hand turn together: both go in a holder that does the turning
    const k = Math.min(1, (veil.clientHeight * 0.9) / W);
    const rig = h('div', 'phone-rig');
    Object.assign(rig.style, { width: px(W), height: px(H), transform: `rotate(90deg) scale(${k})` });
    body.replaceWith(rig);
    rig.append(body);
    // its size in pixels while it is in the holder (it is sized on the screen, not on the holder)
    Object.assign(body.style, { width: px(W), height: px(H), maxHeight: 'none', aspectRatio: 'auto', animation: 'none' });
    // while it turns, the screen stays inside the frame
    body.style.overflow = 'hidden';
    // her hand holds its bottom edge (the right edge of the sideways frame)
    const hw = H * 1.3;
    const hh = hw * 0.97;
    const hand = Object.assign(h('img', 'phone-hand'), { src: HAND_URL, alt: '' });
    const handLeft = W + 0.08 * hh - hw / 2;
    const handTop = H / 2 - hh / 2;
    Object.assign(hand.style, { width: px(hw), left: px(handLeft), top: px(handTop), transform: 'rotate(-90deg)' });
    rig.append(hand);
    void rig.offsetWidth;
    window.setTimeout(() => {
      if (!body.isConnected) return;
      body.classList.add('phone-tilt');
      rig.classList.add('phone-tilt');
      body.classList.remove('phone-upright-content');
      rig.style.transform = 'none';
      // the frame grows as it turns: the hand shrinks as much, so it keeps its size
      hand.style.scale = String(k);
      Object.assign(screen.style, { width: px(Wc), height: px(Hc), left: px(padL), top: px(padT), transform: 'none' });
      tiles.forEach((t, i) => {
        const l = last[i]!;
        Object.assign(t.style, { left: px(l.left), top: px(l.top), width: px(l.width), height: px(l.height) });
      });
      window.setTimeout(() => {
        // sideways now: the hand lets go (it fades while still on the frame)...
        hand.classList.add('away');
        window.setTimeout(() => {
          // ...then everything back to normal
          // (its opening animation stays off: put back in the page it would play again and blink)
          hand.remove();
          body.classList.remove('phone-tilt');
          for (const k2 of ['overflow', 'width', 'height', 'maxHeight', 'aspectRatio'] as const) body.style[k2] = '';
          rig.replaceWith(body);
          for (const k2 of ['position', 'left', 'top', 'width', 'height', 'transform'] as const) screen.style[k2] = '';
          for (const t of tiles) for (const k2 of ['position', 'margin', 'left', 'top', 'width', 'height'] as const) t.style[k2] = '';
        }, 420);
      }, 750);
    }, 600);
  }

  /** Opens the phone straight on an app (e.g. tapping the on-screen quests). */
  openApp(app: AppId): void {
    this.open();
    this.go(app);
  }

  close(): void {
    if (unwrapping) return;
    if (this.veil) logEvent('app', 'close');
    if (this.veil) {
      sfx.close();
      emit('phoneClosed');
    }
    this.veil?.remove();
    this.veil = null;
    this.modals.remove(this);
  }

  onKey(k: MenuKey): void {
    if (unwrapping) return;
    if (k === 'start') return this.close();
    if (k === 'b') {
      if (this.view === 'home') return this.close();
      return this.back();
    }
    if (this.view === 'home') {
      const cols = HOME_COLS;
      const apps = visibleApps();
      if (k === 'left') this.sel = (this.sel + apps.length - 1) % apps.length;
      if (k === 'right') this.sel = (this.sel + 1) % apps.length;
      if (k === 'up') this.sel = (this.sel + apps.length - cols) % apps.length;
      if (k === 'down') this.sel = (this.sel + cols) % apps.length;
      if (k === 'a') return this.go(apps[this.sel]?.id ?? 'home');
      return this.highlight();
    }
    // the shop is two columns: left/right move in the row, and change tab from the edge
    if (this.view === 'negozio' && (k === 'left' || k === 'right')) {
      const atEdge = this.items.length === 0 || (k === 'left' ? this.sel % 2 === 0 : this.sel % 2 === 1 || this.sel === this.items.length - 1);
      if (atEdge && this.shopTabKey(k)) return;
    }
    if (this.view === 'calendario' && (k === 'left' || k === 'right' || k === 'up' || k === 'down')) {
      const step = k === 'left' ? -1 : k === 'right' ? 1 : k === 'up' ? -7 : 7;
      const next = this.sel + step;
      if (next < 0 && k === 'left') return this.moveMonth(-1, true);
      if (next >= this.items.length && k === 'right') return this.moveMonth(1, false);
      this.sel = Math.max(0, Math.min(this.items.length - 1, next));
      return this.highlight();
    }
    if (this.view === 'calendario' && k === 'a') return void this.items[this.sel]?.click();
    if (this.view === 'avvento' && this.items.length) {
      if (k === 'left') this.sel = Math.max(0, this.sel - 1);
      if (k === 'right') this.sel = Math.min(this.items.length - 1, this.sel + 1);
      if (k === 'up') this.sel = Math.max(0, this.sel - 8);
      if (k === 'down') this.sel = Math.min(this.items.length - 1, this.sel + 8);
      if (k === 'a') this.items[this.sel]?.click();
      return this.highlight();
    }
    if (this.view === 'ricettario' && this.items.length) {
      const n = this.items.length;
      const list = this.screen.querySelector('.app-body');
      if (k === 'left') this.sel = Math.max(0, this.sel - 1);
      if (k === 'right') this.sel = Math.min(n - 1, this.sel + 1);
      if (k === 'up') {
        if (list && list.scrollTop > 0 && this.sel < 3) list.scrollBy({ top: -40 });
        else this.sel = Math.max(0, this.sel - 3);
      }
      if (k === 'down') {
        if (this.sel + 3 < n) this.sel += 3;
        else list?.scrollBy({ top: 40 });
      }
      if (k === 'a') this.items[this.sel]?.click();
      return this.highlight();
    }
    if (this.view === 'trofei' && this.trophyPage !== null) {
      if (k === 'left' || k === 'up') this.flipTrophy(-1);
      if (k === 'right' || k === 'down') this.flipTrophy(1);
      return;
    }
    if (this.view === 'bestiario' && this.fishPage !== null) {
      if (k === 'left' || k === 'up') this.flipFish(-1);
      if (k === 'right' || k === 'down') this.flipFish(1);
      return;
    }
    if (this.view === 'bestiario' && this.bestiaryTabs.length) {
      // the tabs are the first items: ◀ ▶ between them, ▼ into the grid; ▲ from the top row back up
      const n = this.items.length;
      const tabs = this.bestiaryTabs.length;
      const mine = this.bestiaryTabs.indexOf(this.bestiaryTab);
      if (this.sel < tabs) {
        if (k === 'left' || k === 'right') this.items[Math.max(0, Math.min(tabs - 1, mine + (k === 'left' ? -1 : 1)))]?.click();
        else if (k === 'down') this.sel = Math.min(n - 1, tabs);
        else if (k === 'a') this.items[this.sel]?.click();
        return this.highlight();
      }
      const j = this.sel - tabs;
      if (k === 'up' && j < BESTIARY_COLS) {
        this.sel = mine;
        return this.highlight();
      }
      if (k === 'left') this.sel = Math.max(tabs, this.sel - 1);
      if (k === 'right') this.sel = Math.min(n - 1, this.sel + 1);
      if (k === 'up') this.sel = Math.max(tabs, this.sel - BESTIARY_COLS);
      if (k === 'down') this.sel = Math.min(n - 1, this.sel + BESTIARY_COLS);
      if (k === 'a') this.items[this.sel]?.click();
      return this.highlight();
    }
    if (this.view === 'galleria' || this.view === 'negozio' || this.view === 'cartelli' || this.view === 'statistiche' || this.view === 'delivery' || this.view === 'trofei' || this.view === 'bestiario') {
      const cols = this.view === 'galleria' ? 5 : this.view === 'trofei' ? TROPHY_COLS : this.view === 'bestiario' ? BESTIARY_COLS : this.view === 'negozio' ? 2 : 1;
      const n = this.items.length;
      if (n === 0) return;
      if (k === 'left') this.sel = Math.max(0, this.sel - 1);
      if (k === 'right') this.sel = Math.min(n - 1, this.sel + 1);
      if (k === 'up') this.sel = Math.max(0, this.sel - cols);
      if (k === 'down') this.sel = Math.min(n - 1, this.sel + cols);
      if (k === 'a') this.items[this.sel]?.click();
      return this.highlight();
    }
    // list apps: arrows scroll
    const list = this.screen.querySelector('.app-body');
    if (list && (k === 'up' || k === 'down')) list.scrollBy({ top: k === 'down' ? 40 : -40 });
  }

  private go(view: AppId | 'home' | 'foto'): void {
    logEvent('app', view);
    if (view !== 'messaggi') this.chatWith = null;
    if (view !== 'rubrica') this.contactOpen = null;
    if (view !== 'bestiario' || this.view !== 'bestiario') this.fishPage = null;
    if (view !== 'trofei' || this.view !== 'trofei') this.trophyPage = null;
    if (view === 'avvento') emit('adventOpened');
    if (view === 'ricettario' && this.view !== 'ricettario') sfx.page();
    if (this.view === 'home') this.homeSel = this.sel;
    if (view === 'home') this.sel = this.homeSel;
    if (view === 'calendario' && this.view !== 'calendario') this.calMonth = null;
    else if ((view === 'galleria' && this.view !== 'foto') || (view === 'negozio' && this.view !== 'negozio') || view === 'cartelli' || view === 'statistiche' || view === 'delivery' || view === 'trofei' || view === 'bestiario') this.sel = 0;
    this.view = view;
    this.items = [];
    this.screen.replaceChildren();
    if (view === 'home') this.renderHome();
    else if (view === 'promemoria') this.renderPromemoria();
    else if (view === 'messaggi') this.renderMessaggi();
    else if (view === 'galleria') this.renderGalleria();
    else if (view === 'profilo') this.renderProfilo();
    else if (view === 'negozio') this.renderNegozio();
    else if (view === 'cartelli') void this.renderCartelli();
    else if (view === 'statistiche') void this.renderStatistiche();
    else if (view === 'ricettario') this.renderRicettario();
    else if (view === 'delivery') this.renderDelivery();
    else if (view === 'rubrica') this.renderRubrica();
    else if (view === 'arreda') this.renderArreda();
    else if (view === 'zaino') this.renderZaino();
    else if (view === 'avvento') this.renderAvvento();
    else if (view === 'trofei') this.renderTrofei();
    else if (view === 'bestiario') this.renderBestiario();
    else if (view === 'calendario') this.renderCalendario();
    else if (view === 'impostazioni') this.renderImpostazioni();
    else this.renderFoto();
  }

  // ---- settings: cloud backup -------------------------------------------------------------

  private renderImpostazioni(): void {
    // backup: one line for her; the technical details under "Opzioni avanzate"
    const st = backupStatus();
    const when = (iso: string) => new Date(iso).toLocaleString('it-IT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    const status = h('div', `slots-safe${st.on && st.result !== 'behind' && st.result !== 'error' ? '' : ' warn'}`,
      !st.on ? '⚠ I progressi sono solo su questo telefono'
      : st.result === 'ok' && st.last ? `✓ I tuoi progressi sono al sicuro · salvati online: ${when(st.last)}`
      : st.result === 'behind' ? "⚠ Online c'è una copia con più progressi: si riprende da «Cambia partita»"
      : st.result === 'error' ? '⚠ Non riesco a salvare online (senza rete?): riprovo da solo'
      : '✓ Salvataggio online attivo');
    // the start screen (slots, "Recupera una partita") comes up at every start
    const switchGame = h('button', 'picker-cancel', 'Cambia partita');
    switchGame.onclick = () => window.location.reload();
    const msg = h('div', 'pass-msg', '');
    const advanced = h('div', 'settings-advanced');
    advanced.hidden = true;
    const advToggle = h('button', 'picker-cancel', 'Opzioni avanzate');
    advToggle.onclick = () => {
      advanced.hidden = !advanced.hidden;
      advToggle.textContent = advanced.hidden ? 'Opzioni avanzate' : 'Nascondi opzioni avanzate';
    };
    const dev = device();
    const nameInput = Object.assign(h('input', 'pass-input settings-input'), { value: dev.name, placeholder: 'nome di questo dispositivo', autocomplete: 'off' });
    const saveName = h('button', 'picker-cancel', 'Rinomina dispositivo');
    saveName.onclick = () => {
      renameDevice(nameInput.value);
      msg.textContent = 'Nome salvato.';
    };
    const tokenInput = Object.assign(h('input', 'pass-input settings-input'), { type: 'password', placeholder: hasManualToken() ? 'token a mano (incolla per cambiarlo)' : 'token a mano (facoltativo)', autocomplete: 'off' });
    const saveToken = h('button', 'picker-cancel', 'Salva token');
    saveToken.onclick = () => {
      setCloudToken(tokenInput.value || null);
      msg.textContent = tokenInput.value ? 'Token salvato.' : 'Token a mano tolto: uso quello della frase segreta.';
    };
    // what happened lately on this phone (no personal texts): to send when something goes wrong
    const copyLog = h('button', 'picker-cancel', 'Copia registro (se qualcosa non va)');
    copyLog.onclick = () => {
      const text = logText();
      void navigator.clipboard?.writeText(text).then(
        () => (msg.textContent = 'Registro copiato: incollalo in un messaggio.'),
        () => (msg.textContent = 'Non riesco a copiarlo da qui.'),
      );
    };
    const backupBtn = h('button', 'picker-ok', 'Backup ora');
    const outcome: Record<string, string> = {
      behind: "Non salvato: online c'è una copia con più progressi (non la sovrascrivo).",
      error: 'Backup non riuscito (token sbagliato o senza rete).',
      off: 'Backup spento: manca il token (frase segreta o token a mano).',
    };
    backupBtn.onclick = () => {
      msg.textContent = 'Salvo…';
      void backupNow().then((r) => {
        if (r === 'ok') this.go('impostazioni');
        else msg.textContent = outcome[r] ?? '';
      });
    };
    advanced.append(
      h('div', 'app-sub', `Dispositivo: ${dev.name} · codice ${dev.id}`),
      h('div', 'app-sub', `Partita: codice ${store.state.saveId || '—'}${hasManualToken() ? ' · token a mano' : ''}`),
      nameInput,
      saveName,
      tokenInput,
      h('div', 'panel-buttons settings-buttons', undefined, [saveToken, backupBtn]),
      copyLog,
    );
    // audio: volumes and track
    const a = audioSettings();
    const volRow = (label: string, value: number, set: (v: number) => void) => {
      const val = h('b', '', `${Math.round(value * 10)}`);
      const minus = h('button', 'picker-cancel vol-btn', '−');
      const plus = h('button', 'picker-cancel vol-btn', '+');
      const change = (d: number) => {
        const v = Math.max(0, Math.min(1, Math.round((Number(val.textContent) + d) * 10) / 100));
        val.textContent = `${Math.round(v * 10)}`;
        set(v);
        sfx.move();
      };
      minus.onclick = () => change(-1);
      plus.onclick = () => change(1);
      return h('div', 'stat vol-row', undefined, [h('span', '', label), h('span', 'vol-ctrl', undefined, [minus, val, plus])]);
    };
    const trackTitle = music.choice === PLACES ? 'Musica dei luoghi' : (content().music?.find((m) => m.id === music.choice)?.title ?? 'Home');
    const trackBtn = h('button', 'picker-cancel', `Brano: ${trackTitle}`);
    trackBtn.onclick = async () => {
      // a gift track shows up only once it is hers; "Musica dei luoghi" first: every place its own
      const owned = (content().music ?? []).filter((m) => store.state.owned.includes(`music:${m.id}`) || (m.price === 0 && !m.gift));
      const pick = await choose(this.hud, this.modals, 'Che musica metto?', ['Musica dei luoghi', ...owned.map((m) => m.title)]);
      if (pick === 0) await music.play(PLACES, store.state.owned);
      else if (pick !== null && owned[pick - 1]) await music.play(owned[pick - 1]!.id, store.state.owned);
      this.go('impostazioni');
    };
    const audioBlock = [
      h('div', 'quest-title', 'Audio'),
      volRow('Musica', a.music, (v) => music.setVolume(v)),
      volRow('Effetti', a.sfx, (v) => saveAudioSettings({ sfx: v })),
      h('div', 'panel-buttons settings-buttons', undefined, [trackBtn]),
    ];
    // "Meno animazioni": the small signs of life (her breathing…) stay still; per phone
    const motionLabel = () => (lessMotionNow() ? 'Animazioni: meno' : 'Animazioni: tutte');
    const motionBtn = h('button', 'picker-cancel', motionLabel());
    motionBtn.onclick = () => {
      setLessMotion(!lessMotionNow());
      motionBtn.textContent = motionLabel();
      sfx.move();
    };
    const replayIntro = h('button', 'picker-cancel', 'Rivedi l\'intro');
    replayIntro.onclick = () => {
      store.set({ ...store.state, introDone: false });
      window.location.reload();
    };
    const replayTutorial = h('button', 'picker-cancel', 'Rivedi il tutorial');
    replayTutorial.onclick = () => {
      // the in-game tutorial and the first-time explanations (cooking, quiz) start over
      store.set({ ...store.state, tutorialDone: false, tipsSeen: [] });
      window.location.reload();
    };
    // she skipped the secret phrase: she can enter it here, without restarting
    const locked = !content().portraits && !content().messages;
    const enterPhrase = h('button', 'picker-ok', 'Inserisci la frase segreta');
    enterPhrase.onclick = () => {
      this.close();
      void askPassphrase(document.getElementById('app') as HTMLElement, unlock).then(() => {
        if (content().portraits || content().messages) window.location.reload();
      });
    };
    const saveBlock = [
      h('div', 'quest-title', 'Salvataggio'),
      status,
      h('div', 'panel-buttons settings-buttons', undefined, [switchGame, advToggle]),
      advanced,
      msg,
    ];
    // a warning about her progress comes first, where she sees it
    const warn = status.classList.contains('warn');
    const body = h('div', 'app-body settings', undefined, [
      ...(locked ? [h('div', 'quest-title', 'Foto, messaggi e musica'), h('div', 'app-sub', 'Non hai ancora inserito la frase segreta.'), enterPhrase] : []),
      ...(warn ? saveBlock : []),
      ...audioBlock,
      h('div', 'quest-title', 'Schermo'),
      h('div', 'panel-buttons settings-buttons', undefined, [motionBtn]),
      h('div', 'quest-title', 'Guida'),
      h('div', 'panel-buttons settings-buttons', undefined, [replayIntro, replayTutorial]),
      ...(warn ? [] : saveBlock),
      h('div', 'quest-title', 'Domande della patente'),
      h('div', 'app-sub credits', 'Quesiti del Ministero delle Infrastrutture e dei Trasporti (Portale dell\'Automobilista), listato del 23/04/2025, dal progetto open source patente-zero. Non affiliato al Ministero. Le schede ufficiali restano quelle dell\'app.'),
    ]);
    this.screen.append(this.header('Impostazioni'), body);
  }

  // ---- practice: pick a chapter (the quiz itself opens full screen) ------------------------

  private async renderCartelli(): Promise<void> {
    this.screen.append(this.header('Allenamento'), h('div', 'empty', 'Carico le domande…'));
    const bank = await loadBank().catch(() => null);
    if (this.view !== 'cartelli') return;
    this.screen.replaceChildren(this.header('Allenamento'));
    if (!bank) {
      this.screen.append(h('div', 'empty', 'Le domande non si caricano: la prima volta serve internet.'));
      return;
    }
    const review = new Set(statsView(store.state, now(), bank.chapters).review.map((t) => t.chapter));
    const ordered = [...bank.chapters.filter((c) => review.has(c.id)), ...bank.chapters.filter((c) => !review.has(c.id))];
    this.items = ordered.map((c) => {
      const b = h('button', `choice chapter-item${review.has(c.id) ? ' review' : ''}`, undefined, [
        h('span', '', c.title),
        review.has(c.id) ? h('span', 'chapter-tag', 'da ripassare') : h('span'),
      ]);
      b.onclick = () => void this.practice(c.id, 'cartelli');
      return b;
    });
    this.screen.append(
      h('div', 'app-sub', 'Scegli un argomento: 10 domande, correzione subito.'),
      h('div', 'app-body chapter-list', undefined, this.items),
      h('div', 'phone-hint', 'La scheda d\'esame completa si fa sulla poltrona in salone.'),
    );
    this.highlight();
  }

  /** Practice opens full screen over the phone; back here afterwards, with fresh stats. */
  private async practice(chapterId: string, from: 'cartelli' | 'statistiche'): Promise<void> {
    await runPracticeFlow(chapterId);
    if (this.isOpen && this.view === from) this.go(from);
  }

  // ---- recipe book -----------------------------------------------------------------------

  private renderRicettario(): void {
    const s = store.state;
    const level = cookLevelFor(s.cookXp);
    const from = cookXpForLevel(level);
    const to = cookXpForLevel(level + 1);
    const bar = h('div', 'xp-bar', undefined, [h('div', 'xp-fill')]);
    (bar.firstChild as HTMLElement).style.width = `${Math.round(((s.cookXp - from) / (to - from)) * 100)}%`;
    const next = nextLockedRecipe(RECIPE_BOOK, level, s.bonusRecipes);
    // the books' recipes show up here once a page opens them (until then: the shelf of books)
    const rows = ALL_RECIPES.filter((r) => Number.isFinite(r.unlock) || s.bonusRecipes.includes(r.id)).map((r) => {
      const mine = s.cookBook[r.id];
      if (r.unlock > level && !s.bonusRecipes.includes(r.id)) {
        return h('div', 'recipe locked', undefined, [
          dishPic(r.id),
          h('div', 'recipe-info', undefined, [h('div', 'recipe-title', '???'), h('div', 'recipe-sub', `Si sblocca al livello di cucina ${r.unlock}`)]),
        ]);
      }
      return h('div', 'recipe', undefined, [
        dishPic(r.id),
        h('div', 'recipe-info', undefined, [
        h('div', 'recipe-head', undefined, [h('span', 'recipe-title', r.title), h('span', 'recipe-stars', mine ? '★'.repeat(mine.best) + '☆'.repeat(3 - mine.best) : 'nuova!')]),
        h('div', 'recipe-sub', r.ingredients.map((i) => INGREDIENTS[i]?.name ?? i).join(' · ')),
        h('div', `recipe-sub ${missingFor(r, s.pantry).length ? 'missing' : 'ready'}`, missingFor(r, s.pantry).length ? `In frigo manca: ${ingredientNames(missingFor(r, s.pantry))}` : 'In frigo c\'è tutto ✓'),
        h('div', 'recipe-sub', mine ? `Cucinata ${mine.times} ${mine.times === 1 ? 'volta' : 'volte'}` : 'Mai cucinata'),
        ]),
      ]);
    });
    this.screen.append(
      this.header('Ricettario'),
      h('div', 'app-body recipes', undefined, [
        h('div', 'quest-title', `Livello di cucina ${level}`),
        bar,
        h('div', 'app-sub', `${s.cookXp - from} / ${to - from} stelle per il prossimo livello. Si cucina ai fornelli.`),
        ...(next
          ? [
              h(
                'div',
                'recipe-next',
                next.unlock === level + 1
                  ? `Prossima ricetta: ${next.title}, ti mancano ${to - s.cookXp} stelle. Oppure fai 10/10 in una spesa e la sblocchi subito.`
                  : `Prossima ricetta: ${next.title} (livello di cucina ${next.unlock}). Con un 10/10 in una spesa la sblocchi subito.`,
              ),
            ]
          : []),
        ...this.bookShelf(level),
        h('div', 'quest-title', 'Le ricette'),
        ...rows,
      ]),
    );
  }

  /** The recipe books: Christmas (the 24th) and the ones of the lake, page by page. */
  private bookShelf(level: number): HTMLElement[] {
    const s = store.state;
    const lake = lakeOpen(s, RECIPE_BOOK, level);
    const covers = booksView(s).map((b) => {
      const pages = b.pages.filter((p) => p.open).length;
      // a book shows itself with its first piece (Christmas: on the 24th, whole)
      const started = b.pages.some((p) => p.have > 0);
      const sub = b.complete ? 'Completo ✓' : started ? `${pages}/4 pagine` : !b.lake ? 'Il 24 dicembre' : lake ? 'Al lago…' : '???';
      const cover = h('button', 'book-cover', undefined, [
        Object.assign(h('img', ''), { src: spriteUrl('ui', started ? `book-${b.id}` : 'book-locked'), alt: '' }),
        h('div', 'book-cover-title', started ? b.title : '???'),
        h('div', 'book-cover-sub', sub),
      ]);
      cover.onclick = () => {
        if (started) return void openBook(this.hud, this.modals, b.id).then(() => this.isOpen && this.view === 'ricettario' && this.go('ricettario'));
        sfx.cancel();
        void think(this.hud, this.modals, [!b.lake ? 'Questo libro arriva il 24 dicembre, con il calendario dell\'Avvento.' : lake ? 'Ancora da scoprire: i suoi pezzi si pescano al lago.' : 'Ancora da scoprire… si trova oltre un portale, quando sarai più brava in cucina.']);
      };
      return cover;
    });
    this.items = covers;
    this.sel = Math.min(this.sel, covers.length - 1);
    return [h('div', 'quest-title', 'Libri di ricette'), h('div', 'book-grid', undefined, covers)];
  }

  // ---- Patentino Delivery: groceries paid with quiz answers -------------------------------

  private renderDelivery(): void {
    emit('deliveryOpened');
    const s = store.state;
    const level = cookLevelFor(s.cookXp);
    const book = unlockedRecipes(ALL_RECIPES, level, s.bonusRecipes).filter((r) => missingFor(r, {}).length > 0);
    // what she can't cook right now comes first: that's what she needs to order
    book.sort((a, b) => Number(missingFor(b, s.pantry).length > 0) - Number(missingFor(a, s.pantry).length > 0));
    this.items = book.map((r) => {
      const missing = missingFor(r, s.pantry);
      const b = h('button', 'choice order-item', undefined, [
        h('span', 'order-title', r.title),
        h('span', `order-status ${missing.length ? 'missing' : 'ready'}`, missing.length ? `manca: ${ingredientNames(missing)}` : 'in frigo c\'è tutto'),
      ]);
      b.onclick = () => void this.order(r.id);
      return b;
    });
    this.screen.append(
      h('div', 'app-header delivery-header', undefined, [
        Object.assign(h('button', 'app-back', '‹'), { onclick: () => this.go('home') }),
        h('span', '', DELIVERY_NAME),
      ]),
      h('div', 'delivery-hero', undefined, [
        Object.assign(h('img', 'delivery-logo'), { src: spriteUrl('ui', 'rider'), alt: '' }),
        h('div', '', undefined, [
          h('div', 'delivery-claim', 'La spesa a casa per chi torna stanco dal lavoro.'),
          h('div', 'delivery-pay', `Qui non paghi in euro: paghi con ${QUIZ_PER_ORDER} quiz della patente.`),
        ]),
      ]),
      h('div', 'app-sub', 'Cosa vuoi cucinare? Ordini la spesa per quella ricetta.'),
      h('div', 'app-body chapter-list', undefined, this.items),
    );
    this.highlight();
    // first time: the app introduces itself
    void tipOnce('delivery-app', [
      `Benvenuta su ${DELIVERY_NAME}!`,
      'L\'app nuova che porta la spesa a casa a chi torna distrutto dal lavoro.',
      `Scegli cosa vuoi cucinare e paghi con ${QUIZ_PER_ORDER} quiz della patente: con ${KIT_FULL_AT} risposte giuste arriva tutta la spesa, con meno solo una parte. Con 10 su 10 c'è anche un regalo.`,
      'Se le fai tutte giuste, sblocchi subito una ricetta nuova.',
    ]);
  }

  private async order(recipeId: string): Promise<void> {
    const recipe = ALL_RECIPES.find((r) => r.id === recipeId);
    if (!recipe) return;
    const done = await payOrder(recipe);
    if (!this.isOpen) return;
    if (!done) return this.go('delivery');
    this.screen.replaceChildren(
      this.header('Ordine consegnato'),
      h('div', 'app-body receipt', undefined, [
        h('div', 'receipt-title', `${recipe.title}`),
        h('div', 'receipt-line', `Risposte giuste: ${done.correct} / ${QUIZ_PER_ORDER}`),
        h('div', 'quest-title', 'Nelle buste'),
        h('div', 'receipt-line', ingredientNames(done.basket.kit) || 'Niente: troppe risposte sbagliate per pagare la spesa.'),
        ...(done.basket.missing?.length
          ? [
              h('div', 'quest-title', 'Non pagato'),
              h('div', 'receipt-line receipt-missing', `${ingredientNames(done.basket.missing)}: servono almeno ${KIT_FULL_AT} risposte giuste per avere tutta la spesa. Riordina per completarla.`),
            ]
          : []),
        ...(done.basket.extras.length ? [h('div', 'quest-title', 'Regalo per il 10 su 10'), h('div', 'receipt-line', ingredientNames(done.basket.extras))] : []),
        h('div', 'app-sub', done.reward ? `+${done.reward.xp} XP, +${done.reward.coins} monetine` : ''),
        ...(done.basket.bonusRecipe
          ? [
              h('div', 'quest-title', 'Tutte giuste!'),
              h('div', 'receipt-line receipt-bonus', `Ricetta sbloccata: ${ALL_RECIPES.find((r) => r.id === done.basket.bonusRecipe)?.title ?? ''}. I suoi ingredienti ora si possono ordinare.`),
            ]
          : []),
        h('div', 'app-sub', done.basket.kit.length ? 'È nel frigo, in corridoio.' : 'Il rider è ripartito con le buste…'),
      ]),
    );
  }

  // ---- stats ---------------------------------------------------------------------------

  private async renderStatistiche(): Promise<void> {
    this.screen.append(this.header('Statistiche'));
    const bank = await loadBank().catch(() => null);
    if (this.view !== 'statistiche') return;
    const v = statsView(store.state, now(), bank?.chapters ?? []);
    const body = h('div', 'app-body stats');
    const s = v.summary;
    const box = (value: string, label: string) => h('div', 'stat-box', undefined, [h('b', '', value), h('span', '', label)]);
    body.append(
      h('div', 'stats-summary', undefined, [
        box(String(s.count), 'schede nel gioco'),
        box(String(s.passed), 'promosse'),
        box(s.avgErrors === null ? '–' : String(s.avgErrors).replace('.', ','), 'errori medi'),
      ]),
    );
    // trend: errors of the last schede; the line is the pass threshold (3 errors)
    const MAXBAR = 12;
    const chart = (title: string, values: readonly number[]) => {
      const bars = h(
        'div',
        'stats-bars',
        undefined,
        values.map((e) => {
          const bar = h('div', `stats-bar${e <= PASS_MAX_ERRORS ? ' ok' : ''}`, undefined, [h('span', '', String(e))]);
          bar.style.height = `${Math.max(6, Math.round((Math.min(e, MAXBAR) / MAXBAR) * 100))}%`;
          return bar;
        }),
      );
      const plot = h('div', 'stats-plot', undefined, [bars, h('div', 'stats-threshold')]);
      plot.style.setProperty('--threshold-frac', String(PASS_MAX_ERRORS / MAXBAR));
      return h('div', 'stats-chart', undefined, [
        h('div', 'stats-chart-title', title),
        values.length ? plot : h('div', 'app-sub', 'Ancora nessuna scheda.'),
      ]);
    };
    body.append(
      h('div', 'quest-title', 'Errori nelle ultime schede'),
      chart('Nel gioco', v.trend.game),
      chart('App ufficiale', v.trend.official),
      h('div', 'app-sub', 'La linea tratteggiata è il limite della promozione: 3 errori.'),
      h('div', 'quest-title', 'Argomenti (ultimi 30 giorni)'),
    );
    this.items = [];
    if (!v.topics.length) body.append(h('div', 'app-sub', 'Fai qualche scheda o allenamento: dopo 8 risposte su un argomento compare qui.'));
    const review = new Set(v.review.map((t) => t.chapter));
    for (const t of v.topics) {
      const pct = Math.round(t.rate * 100);
      const meter = h('div', 'topic-meter', undefined, [h('div', 'topic-fill')]);
      (meter.firstChild as HTMLElement).style.width = `${pct}%`;
      const row = h('div', `topic-row${review.has(t.chapter) ? ' review' : ''}`, undefined, [
        h('div', 'topic-head', undefined, [h('span', '', t.title), h('b', '', `${pct}%`)]),
        meter,
        h('div', 'topic-sub', `${t.wrong} ${t.wrong === 1 ? 'errore' : 'errori'} su ${t.answered} risposte`),
      ]);
      if (review.has(t.chapter)) {
        const go = h('button', 'picker-ok topic-go', 'Allenati');
        go.onclick = () => void this.practice(t.chapter, 'statistiche');
        this.items.push(go);
        row.append(go);
      }
      body.append(row);
    }
    this.screen.append(body);
    if (this.items.length) this.highlight();
  }

  // ---- shop: posters, music, and her posters (move / take down) --------------------------

  private shopTab: ShopTab = 'poster';

  private renderNegozio(): void {
    const s = store.state;
    const tabs = SHOP_TABS.map((t) => {
      const b = h('button', `shop-tab ${this.shopTab === t ? 'active' : ''}`, SHOP_TAB_LABEL[t]);
      b.onclick = () => this.switchTab(t);
      return b;
    });
    const body = h('div', 'app-body shop-grid');
    if (this.shopTab === 'poster') this.fillPosterShop(body);
    else if (this.shopTab === 'musica') this.fillMusicShop(body);
    else if (this.shopTab === 'mobili') this.fillFurnitureShop(body);
    else if (this.shopTab === 'tinte') this.fillTintShop(body);
    else this.fillMyPosters(body);
    this.screen.append(this.header('Negozio'), h('div', 'shop-tabs', undefined, tabs), h('div', 'app-sub', `Monetine: ● ${s.coins} · ◀ ▶ cambia scheda`), body);
    this.sel = Math.min(this.sel, Math.max(0, this.items.length - 1));
    this.highlight();
  }

  private switchTab(t: ShopTab): void {
    this.shopTab = t;
    this.sel = 0;
    this.go('negozio');
  }

  /** ◀ ▶ switch tabs inside the shop (called from onKey). */
  private shopTabKey(k: MenuKey): boolean {
    const i = SHOP_TABS.indexOf(this.shopTab);
    if (k === 'left' && i > 0) this.switchTab(SHOP_TABS[i - 1] ?? 'poster');
    else if (k === 'right' && i < SHOP_TABS.length - 1) this.switchTab(SHOP_TABS[i + 1] ?? 'miei');
    else return false;
    return true;
  }

  // ---- furniture and colours: bought here, delivered as a parcel ------------------------

  private fillFurnitureShop(body: HTMLElement): void {
    body.append(h('div', 'app-sub', 'Arriva un pacco in cortile, vicino al cancello (su dalla porta della cucina).'));
    for (const e of byAvailability(FURNITURE_SHOP, (e) => requirementFor('mobili', e.price), () => false)) {
      const req = requirementFor('mobili', e.price);
      body.append(meets(store.state, req) ? this.row(furnitureDataUrl(e.sprite), e.name, `● ${e.price}`, '', () => void this.buyPiece(e.id)) : this.lockedRow(furnitureDataUrl(e.sprite), e.name, req));
    }
  }

  private async buyPiece(id: string): Promise<void> {
    const e = FURNITURE_SHOP.find((x) => x.id === id);
    if (!e) return;
    const pick = await choose(this.hud, this.modals, e.name, [`Compra per ● ${e.price}`, 'Lascia stare']);
    if (pick !== 0) return;
    const r = buyFurniture(store.state, id);
    if (!r.ok) {
      await think(this.hud, this.modals, [r.reason === 'monetine' ? `Servono ${e.price} monetine: un po' di quiz e ci siamo!` : 'Non si può.']);
      return;
    }
    store.set(r.state);
    sfx.purchase();
    await think(this.hud, this.modals, [`${e.name}: ordinato!`, 'Il pacco ti aspetta in cortile, vicino al cancello.']);
    this.go('negozio');
  }

  private fillTintShop(body: HTMLElement): void {
    body.append(h('div', 'app-sub', `Un colore comprato resta tuo: lo cambi quando vuoi da Arreda. ● ${TINT_PRICE} l'uno.`));
    const seen = new Set<string>();
    for (const sprite of Object.keys(TINTABLE) as FurnitureKey[]) {
      const group = tintGroup(sprite);
      if (seen.has(group)) continue;
      seen.add(group);
      const have = ownedTints(store.state, sprite);
      for (const t of Object.keys(TINTS) as TintId[]) {
        if (have.includes(t)) continue;
        const title = `${itemName(sprite)} · ${TINTS[t].name}`;
        const req = requirementFor('mobili', TINT_PRICE);
        body.append(meets(store.state, req) ? this.row(furnitureDataUrl(sprite, t), title, `● ${TINT_PRICE}`, '', () => void this.buyColour(sprite, t, title)) : this.lockedRow(furnitureDataUrl(sprite, t), title, req));
      }
    }
  }

  private async buyColour(sprite: PieceSprite, tint: TintId, title: string): Promise<void> {
    const pick = await choose(this.hud, this.modals, title, [`Compra per ● ${TINT_PRICE}`, 'Lascia stare']);
    if (pick !== 0) return;
    const r = buyTint(store.state, sprite, tint);
    if (!r.ok) {
      await think(this.hud, this.modals, [r.reason === 'monetine' ? `Servono ${TINT_PRICE} monetine.` : 'Ce l\'hai già.']);
      return;
    }
    store.set(r.state);
    sfx.purchase();
    await think(this.hud, this.modals, [`${title}: è tuo!`, 'Da Arreda prendi il mobile e premi "Colore".']);
    this.go('negozio');
  }

  /** One gift of a streak milestone, opened: what it is and where it went (Art Bible §6). */
  private async showStreakGift(gift: StreakGift, days: number, box: { closed: string; open: string }): Promise<void> {
    const streak = `${days} giorni di fila!`;
    if (gift.kind === 'piece') {
      await unbox(this.hud, this.modals, { name: gift.name, image: furnitureDataUrl(gift.sprite), note: `${streak} Nello zaino: lo posi da Arreda.`, box });
    } else if (gift.kind === 'ticket') {
      await unbox(this.hud, this.modals, { name: 'Biglietto di pesca!', image: spriteUrl('ui', 'fishTicket'), note: `${streak} 20 lanci in più al lago, quando vuoi: lo usi dal Bestiario.`, box });
    } else if (gift.kind === 'joker') {
      await unbox(this.hud, this.modals, { name: 'Un jolly per la serie!', image: spriteUrl('ui', 'jokerShield'), note: `${streak} Se un giorno salti, la serie non si rompe. Lo vedi in Trofei.`, box, aura: 'rara' });
    } else {
      const title = content().music?.find((m) => m.id === gift.id)?.title ?? 'Un brano nuovo';
      await unbox(this.hud, this.modals, { name: title, image: spriteUrl('ui', 'musicNote'), note: `${streak} Un brano nuovo: lo scegli da Impostazioni › Brano.`, box, aura: 'leggendaria' });
      await music.play(gift.id, store.state.owned);
      // his message for it: the line 'chat.canzone' in the sealed bundle (his words)
      chatAbout('canzone');
    }
  }

  // ---- the advent calendar ---------------------------------------------------------------

  private renderAvvento(): void {
    const t = now();
    const key = dayKey(t);
    const today = adventToday(store.state, t);
    const view = adventView(store.state, t);
    const sp = specialsView(store.state, t, photoIds());
    const body = h('div', 'app-body');
    // the night of 30 November (the day starts at 4:00) it has not started yet
    const before = key.slice(5, 7) === '11';
    const after = today.day === null && !before;
    const done = quizzesOn(store.state, t);
    const star = today.day !== null && today.day >= 2 ? sp.days[today.day - 2] : null;
    body.append(
      h('div', 'advent-pitch', `Il calendario dell'Avvento: ogni giorno con i ${QUIZ_GOAL} quiz si apre il pacchetto, una decorazione per la casa. Se completi la giornata (${QUIZ_GOAL} quiz e una scheda) si accende anche la stellina ⭐, con dentro una decorazione per il tuo albero. I giorni saltati restano chiusi.`),
      h(
        'div',
        'app-sub',
        before
          ? 'Si comincia il 1° dicembre: una casella al giorno!'
          : sp.tree === 'ready'
            ? 'Il tuo albero ti aspetta nella casella 1: prendilo!'
            : after
              ? 'Buone feste! Ecco quello che hai trovato.'
              : today.status === 'ready'
                ? 'Il pacchetto di oggi è pronto: aprilo!'
                : star === 'ready'
                  ? 'La stellina di oggi è accesa: aprila!'
                  : today.status === 'locked'
                    ? `Fai i ${QUIZ_GOAL} quiz di oggi per il pacchetto (${Math.min(done, QUIZ_GOAL)}/${QUIZ_GOAL}).`
                    : star === 'today'
                      ? 'Pacchetto aperto! Completa la giornata (quiz e scheda) per la stellina.'
                      : 'Tutto aperto per oggi. A domani!',
      ),
    );
    if (sp.leftover !== 'none') {
      const b = h('button', `advent-leftover${sp.leftover === 'ready' ? ' ready' : ''}`, sp.leftover === 'ready' ? '🌟 Un ricordo per il tuo albero: aprilo!' : '🌟 Un ricordo ti aspetta: completa una giornata (quiz e scheda).');
      b.onclick = () => void this.claimSpecialHere();
      this.items.push(b);
      body.append(b);
    }
    // what she missed is not lost: the weekend merchant has it (5/12)
    const missed = missedAdvent(store.state, t);
    if (missed.length) body.append(h('div', 'advent-merchant', `🧺 Le caselle rimaste chiuse non sono perse: le ha il mercante, in giardino il sabato e la domenica.`));
    const grid = h('div', 'advent-grid');
    view.forEach((st, i) => {
      const d = i + 1;
      const item = ADVENT[i];
      const boxReady = st === 'today' && today.status === 'ready';
      const starReady = d === 1 ? sp.tree === 'ready' : sp.days[d - 2] === 'ready';
      const cell = h('button', `advent-cell ${st}${boxReady || starReady ? ' ready' : ''}`);
      const img = (src: string, cls: string) => Object.assign(h('img', cls), { src, alt: '' });
      // the box: found (the decoration with the stamp), left closed (the empty box), to come (the gift)
      // a box recovered from the weekend merchant: open, with its own stamp (not on its day)
      const recovered = recoveredBox(store.state, `${seasonYear()}-12-${String(d).padStart(2, '0')}`);
      if (st === 'opened' && item) cell.append(img(item.sprite ? furnitureDataUrl(item.sprite) : giftUrl('big', true), 'advent-pic'), stampMark(false, recovered ? 'Ritrovato' : 'Preso!'));
      else cell.append(img(giftUrl(d === 24 ? 'big' : 'small', st === 'missed'), `advent-gift${boxReady ? ' ready' : ''}`));
      cell.append(this.adventStar(d, sp, starReady), h('span', 'advent-num corner', String(d)));
      cell.onclick = () => void this.openBox(d, st, cell);
      this.items.push(cell);
      grid.append(cell);
    });
    body.append(grid);
    this.screen.append(this.header('Avvento'), body);
    const first = this.items.findIndex((x) => x.classList.contains('ready'));
    this.sel = first >= 0 ? first : Math.min(Math.max(0, (today.day ?? 1) - 1 + (sp.leftover !== 'none' ? 1 : 0)), this.items.length - 1);
    this.highlight();
  }

  /** The special of a day, in the corner of its box: the tree (the 1st), the star, or what it held. */
  private adventStar(d: number, sp: SpecialsView, ready: boolean): HTMLElement {
    const el = h('span', `advent-star${ready ? ' ready' : ''}`);
    if (d === 1) {
      el.classList.add('tree', sp.tree === 'claimed' ? 'claimed' : 'waiting');
      el.append(Object.assign(h('img', 'advent-star-pic'), { src: furnitureDataUrl(TREE_SPRITE), alt: '' }));
      return el;
    }
    const st = sp.days[d - 2];
    const got = st === 'claimed' ? specialOn(store.state, `${seasonYear()}-12-${String(d).padStart(2, '0')}`) : null;
    const o = got ? ornamentOf(got) : null;
    if (o) {
      el.classList.add('claimed');
      el.append(ornamentEl(o));
      return el;
    }
    el.classList.add(st ?? 'future');
    el.append(hasSprite('furniture', 'specialStar') ? Object.assign(h('img', 'advent-star-pic'), { src: spriteUrl('furniture', 'specialStar'), alt: '' }) : h('span', 'advent-star-glyph', '★'));
    return el;
  }

  // ---- the calendar: the streak day by day, and the prizes waiting ----------------------------

  /** the month on screen (null: the current one) */
  private calMonth: { year: number; month: number } | null = null;

  private moveMonth(dir: -1 | 1, toEnd: boolean): void {
    const t = now();
    const key = dayKey(t);
    const cur = this.calMonth ?? { year: Number(key.slice(0, 4)), month: Number(key.slice(5, 7)) - 1 };
    const v = monthView(store.state, cur.year, cur.month, t);
    if (dir < 0 ? !v.canPrev : !v.canNext) return;
    const m = cur.year * 12 + cur.month + dir;
    this.calMonth = { year: Math.floor(m / 12), month: m % 12 };
    sfx.page();
    this.renderCalendarioMonth(toEnd ? 'end' : 'start');
  }

  private renderCalendario(): void {
    // a prize waiting: open on its month
    const ready = firstReadyPrizeDay(store.state, now());
    if (ready) this.calMonth = { year: Number(ready.slice(0, 4)), month: Number(ready.slice(5, 7)) - 1 };
    this.renderCalendarioMonth('today');
  }

  private renderCalendarioMonth(focus: 'today' | 'start' | 'end' | number): void {
    this.items = [];
    this.screen.replaceChildren();
    const t = now();
    const key = dayKey(t);
    const cur = this.calMonth ?? { year: Number(key.slice(0, 4)), month: Number(key.slice(5, 7)) - 1 };
    const v = monthView(store.state, cur.year, cur.month, t);
    const st = streakOf(store.state.streakDays, key, store.state.jokerGifts);
    // today's full day: the stamp lands now, the first time she looks
    const stampNow = toCollect(store.state, t).some((x) => x.kind === 'stamp') && v.cells.some((c) => c.key === key);
    if (stampNow) {
      store.set(markStampSeen(store.state, t));
      logEvent('collect', 'stamp');
      window.setTimeout(() => sfx.confirm(), 350);
    }
    const body = h('div', 'app-body');
    const jokers = st.jokers ? ` · ${'🛡️'.repeat(st.jokers)}` : '';
    const streakLine = h('div', 'cal-top', undefined, [h('div', 'quest-title', `🔥 ${st.current} ${st.current === 1 ? 'giorno' : 'giorni'} di fila${jokers}`)]);
    body.append(streakLine);
    const prev = h('button', `cal-arrow${v.canPrev ? '' : ' off'}`, '◀');
    const next = h('button', `cal-arrow${v.canNext ? '' : ' off'}`, '▶');
    prev.onclick = () => this.moveMonth(-1, false);
    next.onclick = () => this.moveMonth(1, false);
    const title = new Date(Date.UTC(v.year, v.month, 1)).toLocaleDateString('it-IT', { month: 'long', year: 'numeric', timeZone: 'UTC' });
    body.append(h('div', 'cal-nav', undefined, [prev, h('span', 'cal-month', title[0]!.toUpperCase() + title.slice(1)), next]));
    // a month over six weeks: shorter rows, so it all fits
    const grid = h('div', `cal-grid${v.offset + v.cells.length > 35 ? ' six' : ''}`);
    for (const d of ['L', 'M', 'M', 'G', 'V', 'S', 'D']) grid.append(h('div', 'cal-wd', d));
    for (let i = 0; i < v.offset; i++) grid.append(h('div', 'cal-empty'));
    for (const c of v.cells) {
      const g = c.gift?.kind === 'streak' ? c.gift : null;
      const el = h('button', `cal-day ${c.mark}${g ? ' prize' : ''}${g?.big ? ' big' : ''}${g?.ready ? ' ready' : ''}`);
      el.append(h('span', 'cal-num', String(c.day)));
      const pic = this.calendarPic(c);
      if (pic) el.append(pic);
      // a full day keeps its tick, in the corner when a gift sits on it
      if (c.mark === 'done') el.append(h('span', `cal-stamp${pic ? ' corner' : ''}${c.key === key && stampNow ? ' stamp-in' : ''}`, '✓'));
      else if (c.mark === 'joker') el.append(h('span', 'cal-stamp joker', '🛡️'));
      if (g?.claimed) el.append(stampMark());
      el.onclick = () => void this.calendarDay(c, el);
      this.items.push(el);
      grid.append(el);
    }
    body.append(grid);
    const pic = (src: string) => Object.assign(h('img', 'cal-legend-pic'), { src, alt: '' });
    streakLine.append(
      h('div', 'cal-legend', undefined, [
        h('span', '', undefined, [h('span', 'cal-legend-tick', '✓'), 'giornata completa']),
        h('span', '', undefined, [pic(giftUrl('medium')), 'premio della serie']),
        ...(v.cells.some((c) => c.gift?.kind === 'advent') ? [h('span', '', undefined, [pic(giftUrl('small')), 'Avvento di oggi'])] : []),
      ]),
    );
    this.screen.append(this.header('Calendario'), body);
    const todayIdx = v.cells.findIndex((c) => c.key === key);
    const readyIdx = v.cells.findIndex((c) => c.gift?.kind === 'streak' && c.gift.ready);
    this.sel = typeof focus === 'number' ? focus : focus === 'end' ? this.items.length - 1 : focus === 'start' ? 0 : Math.max(0, readyIdx >= 0 ? readyIdx : todayIdx);
    this.highlight();
  }

  /** What sits on a day: the prize (shown, or wrapped), the advent box, or nothing. */
  private calendarPic(c: CalendarCell): HTMLElement | null {
    const g = c.gift;
    if (!g) return null;
    // only today's advent box: the month belongs to the streak prizes (the Avvento app has the rest)
    if (g.kind === 'advent') return !g.opened && c.mark === 'today' ? Object.assign(h('img', 'cal-pic advent'), { src: giftUrl('small'), alt: '' }) : null;
    // the prize itself when won, or when it is the next one; wrapped otherwise
    if (g.claimed) return Object.assign(h('img', 'cal-pic won'), { src: g.sprite ? furnitureDataUrl(g.sprite) : giftUrl(g.big ? 'big' : 'medium', true), alt: '' });
    // reached: the box waits, glowing, to be opened
    if (g.ready) return Object.assign(h('img', `cal-pic${g.big ? ' big' : ''}`), { src: giftUrl(g.big ? 'big' : 'medium'), alt: '' });
    if (g.revealed && g.sprite) return Object.assign(h('img', 'cal-pic'), { src: furnitureDataUrl(g.sprite), alt: '' });
    return Object.assign(h('img', `cal-pic${g.big ? ' big' : ''}`), { src: giftUrl(g.big ? 'big' : 'medium'), alt: '' });
  }

  private async calendarDay(c: CalendarCell, el?: HTMLElement): Promise<void> {
    if (unwrapping) return;
    const t = dayKey(now());
    const away = Math.round((Date.parse(`${c.key}T12:00:00Z`) - Date.parse(`${t}T12:00:00Z`)) / 86400000);
    const when = away === 1 ? 'Domani' : `Tra ${away} giorni`;
    const g = c.gift;
    if (g?.kind === 'streak') {
      if (g.ready) {
        const r = claimStreakReward(store.state, g.days, now());
        if (!r) return;
        store.set(r.state);
        logEvent('collect', `streak ${g.days}`);
        const idx = el ? this.items.indexOf(el) : -1;
        if (el) await unwrap(el, g.sprite ? furnitureDataUrl(g.sprite) : giftUrl(g.big ? 'big' : 'medium', true));
        // the big show, right here, one parcel per gift (pieces straight into the backpack)
        const box = { closed: giftUrl(g.big ? 'big' : 'medium'), open: giftUrl(g.big ? 'big' : 'medium', true) };
        for (const gift of r.reward.gifts) await this.showStreakGift(gift, g.days, box);
        if (this.view === 'calendario') this.renderCalendarioMonth(idx >= 0 ? idx : 'today');
        return;
      }
      if (g.claimed) return think(this.hud, this.modals, [`${g.days} giorni di fila: ${g.name}!`, 'Preso: è già tuo, in casa o nello zaino.']);
      const how = `Ogni giorno ${QUIZ_GOAL} quiz e una scheda, senza saltare.`;
      if (g.big) return think(this.hud, this.modals, [`${when}: ${g.days} giorni di fila!`, 'Il premio più grande di tutti… una sorpresa speciale.', how]);
      if (g.revealed) return think(this.hud, this.modals, [`${when}: ${g.days} giorni di fila.`, `In premio: ${g.name}!`, how]);
      return think(this.hud, this.modals, [`${when}: ${g.days} giorni di fila.`, 'In premio… è una sorpresa!', how]);
    }
    if (g?.kind === 'advent' && adventToday(store.state, now()).day !== null) return this.go('avvento');
    if (g?.kind === 'advent') return think(this.hud, this.modals, [`${g.n} dicembre: una casella del calendario dell'avvento.`]);
    if (c.mark === 'done') return think(this.hud, this.modals, ['Giornata completa ✓', 'Quiz e scheda fatti.']);
    if (c.mark === 'joker') return think(this.hud, this.modals, ['Qui ti ha salvato un jolly 🛡️', 'La serie è andata avanti lo stesso.']);
    if (c.mark === 'missed') return think(this.hud, this.modals, ['Qui la giornata non è stata completata.']);
    if (c.mark === 'today') return think(this.hud, this.modals, [`Oggi: ${QUIZ_GOAL} quiz e una scheda per il timbro ✓`]);
  }

  /** the trophy page open in Trofei (index in TROPHIES), null: the shelves */
  private trophyPage: number | null = null;

  /**
   * Trophies on wooden shelves, five a shelf with their name plate: the won ones in colour, the
   * others in shadow; the golden wing (the hard ones) on its own shelves. A opens a trophy's page.
   */
  private renderTrofei(): void {
    if (this.trophyPage !== null) return this.renderTrophyPage(this.trophyPage);
    const body = h('div', 'app-body');
    const won = (t: (typeof TROPHIES)[number]) => store.state.trophies.includes(t.id);
    const count = TROPHIES.filter(won).length;
    const fill = h('span', 'collection-fill');
    fill.style.width = `${Math.round((count / TROPHIES.length) * 100)}%`;
    body.append(h('div', 'collection-bar', undefined, [h('span', 'collection-label', 'Trofei'), h('span', 'collection-track', undefined, [fill]), h('b', '', `${count}/${TROPHIES.length}`)]));
    for (const [title, list] of [
      ['', TROPHIES.filter((t) => !t.hard)],
      ["Ala d'oro: le sfide più difficili", TROPHIES.filter((t) => t.hard)],
    ] as const) {
      if (title) body.append(h('div', 'quest-title shelf-title', `${title} (${list.filter(won).length}/${list.length})`));
      for (let r = 0; r < list.length; r += TROPHY_COLS) {
        const row = list.slice(r, r + TROPHY_COLS);
        const stand = h('div', 'shelf-stand');
        const plates = h('div', 'shelf-plates');
        for (const t of row) {
          const ok = won(t);
          const cell = h('button', `shelf-trophy${ok ? ' won' : ' locked'}`, undefined, [Object.assign(h('img', 'shelf-pic'), { src: furnitureDataUrl(t.sprite), alt: '' })]);
          const at = TROPHIES.indexOf(t);
          cell.onclick = () => {
            this.trophyPage = at;
            sfx.page();
            this.redraw();
          };
          this.items.push(cell);
          stand.append(cell);
          plates.append(h('span', `shelf-plate${ok ? ' won' : ''}`, t.name));
        }
        body.append(h('div', `shelf${title ? ' gold' : ''}`, undefined, [stand, h('div', 'shelf-plank'), plates]));
      }
    }
    this.screen.append(this.header('Trofei'), body);
    this.highlight();
  }

  /** One trophy: on its pedestal, how it is won, and how far she is (for the counted ones). */
  private renderTrophyPage(i: number): void {
    const t = TROPHIES[i];
    if (!t) {
      this.trophyPage = null;
      return this.renderTrofei();
    }
    const ok = store.state.trophies.includes(t.id);
    const p = trophyProgress(store.state, t.id, dayKey(now()), RECIPE_BOOK.map((r) => r.id));
    const show = h('div', `trophy-show${ok ? '' : ' locked'}${t.hard ? ' gold' : ''}`, undefined, [Object.assign(h('img', 'trophy-show-pic'), { src: furnitureDataUrl(t.sprite), alt: '' }), h('span', 'trophy-show-base')]);
    show.onclick = (e) => this.flipTrophy((e as MouseEvent).offsetX < show.clientWidth / 2 ? -1 : 1);
    const info = h('div', 'fish-info trophy-info', undefined, [
      h('div', 'fish-name', t.name),
      h('span', `fish-rarity${ok ? ' won' : ''}${t.hard ? ' leggendario' : ''}`, ok ? 'Vinto!' : t.hard ? "Da vincere · ala d'oro" : 'Da vincere'),
      h('div', 'fish-note', ok ? `${t.how} Lo trovi nella Hall of Fame, oltre il portale.` : t.how),
      ...(p && !ok
        ? [
            h('div', 'trophy-progress-title', `A che punto sei: ${p.have} / ${p.need}`),
            (() => {
              const f = h('span', 'collection-fill');
              f.style.width = `${Math.round((p.have / p.need) * 100)}%`;
              return h('span', 'collection-track trophy-progress', undefined, [f]);
            })(),
            h('div', 'trophy-left', `Ancora ${p.need - p.have} ${p.unit}.`),
          ]
        : []),
      h('div', 'phone-hint fish-foot', '◀ ▶ sfoglia · B mensola'),
    ]);
    this.screen.append(this.header('Trofei'), h('div', 'app-body fish-page', undefined, [show, info]));
  }

  private flipTrophy(step: number): void {
    if (this.trophyPage === null) return;
    this.trophyPage = (this.trophyPage + step + TROPHIES.length) % TROPHIES.length;
    this.sel = this.trophyPage;
    sfx.page();
    this.redraw();
  }

  /** the fish page open in the Bestiario (index in the list), null: the index */
  private fishPage: number | null = null;
  /** which collection the Bestiario shows */
  private bestiaryTab: BestiaryTab = 'pesci';
  /** the tabs on top of the index (none: only the lake's fish so far) */
  private bestiaryTabs: BestiaryTab[] = [];

  /** The creatures of the open tab, the same shape for fish and insects. */
  private bestiaryEntries(): BestiaryEntry[] {
    const s = store.state;
    if (this.bestiaryTab === 'insetti' || this.bestiaryTab === 'minuscoli')
      return insectView(s, this.bestiaryTab === 'minuscoli' ? 'prato' : 'lago').map((i) => ({ ...i, image: insectImage(i.id, i.family), verb: 'Preso' }));
    return bestiaryView(s, this.bestiaryTab === 'abissi' ? 'abissi' : 'lago').map((f) => ({ ...f, image: fishImage(f.id, f.kind), verb: 'Pescato' }));
  }

  /**
   * The Bestiario: every creature numbered in one grid, a dark silhouette until she catches it;
   * A opens its page (◀ ▶ leaf through it like a book, B back to the index). Tabs on top once
   * there is more than the lake: Pesci, Abissi (the trawler is ready, 8/12), Insetti (one caught).
   */
  private renderBestiario(): void {
    const s0 = store.state;
    // the Minuscoli (8/12) once she has been in the Prato Alto, or caught one
    const tiny = s0.tipsSeen.includes('prato') || TINY_INSECTS.some((i) => s0.bestiary.insects[i.id]);
    const more: BestiaryTab[] = [
      ...(deepOpen(s0) || DEEP_SPECIES.some((f) => s0.bestiary.fish[f.id]) ? ['abissi' as const] : []),
      ...(Object.keys(s0.bestiary.insects).length > 0 ? ['insetti' as const] : []),
      ...(tiny ? ['minuscoli' as const] : []),
    ];
    this.bestiaryTabs = more.length ? ['pesci', ...more] : [];
    if (!this.bestiaryTabs.includes(this.bestiaryTab)) this.bestiaryTab = 'pesci';
    const all = this.bestiaryEntries();
    if (this.fishPage !== null) return this.renderFishPage(all, this.fishPage);
    const insects = this.bestiaryTab === 'insetti' || this.bestiaryTab === 'minuscoli';
    const body = h('div', 'app-body');
    const TAB_LABEL: Record<BestiaryTab, string> = { pesci: '🐟 Pesci', abissi: '🌊 Abissi', insetti: '🦋 Insetti', minuscoli: '🐞 Minuscoli' };
    const tabs = this.bestiaryTabs.map((t, ti) => {
          const b = h('button', `shop-tab ${this.bestiaryTab === t ? 'active' : ''}`, TAB_LABEL[t]);
          b.onclick = () => {
            if (this.bestiaryTab === t) return;
            this.bestiaryTab = t;
            this.sel = ti;
            sfx.page();
            this.redraw();
          };
          this.items.push(b);
          return b;
        });
    const caught = all.filter((f) => f.caught).length;
    const fill = h('span', 'collection-fill');
    fill.style.width = `${Math.round((caught / all.length) * 100)}%`;
    body.append(h('div', 'collection-bar', undefined, [h('span', 'collection-label', this.bestiaryTab === 'minuscoli' ? 'Minuscoli' : insects ? 'Insetti' : this.bestiaryTab === 'abissi' ? 'Acque Profonde' : 'Pesci'), h('span', 'collection-track', undefined, [fill]), h('b', '', `${caught}/${all.length}`)]));
    const grid = h('div', `bestiary-index${insects ? ' insects' : ''}`);
    const mark = { comune: '', noncomune: '', raro: '✦', leggendario: '✦✦✦' } as const;
    all.forEach((f, i) => {
      const ok = f.caught > 0;
      const cell = h('button', `bestiary-cell${ok ? ' won' : ' unknown'} ${f.kind}`, undefined, [
        h('span', 'bestiary-num', String(f.number).padStart(2, '0')),
        ...(mark[f.kind] ? [h('span', 'bestiary-mark', mark[f.kind])] : []),
        Object.assign(h('img', 'bestiary-pic'), { src: f.image, alt: '' }),
        h('span', 'bestiary-name', ok ? f.name : '???'),
      ]);
      cell.onclick = () => {
        this.fishPage = i;
        this.sel = i + this.bestiaryTabs.length;
        sfx.page();
        this.redraw();
      };
      this.items.push(cell);
      grid.append(cell);
    });
    body.append(grid);
    // fishing tickets (a streak prize): she sees she has them, and uses one whenever she likes
    const tickets = store.state.fishTickets;
    if (tickets > 0 && this.bestiaryTab === 'pesci') {
      const use = h('button', 'picker-ok ticket-use', `🎫 Usa un biglietto di pesca: +${TICKET_CASTS} lanci oggi`);
      use.onclick = async () => {
        const next = useFishTicket(store.state, now());
        if (!next) return;
        store.set(next);
        logEvent('fish', 'ticket');
        sfx.purchase();
        await think(this.hud, this.modals, [`${TICKET_CASTS} lanci in più per oggi: ora ne hai ${castsLeft(store.state, now())}!`, 'Il lago ti aspetta.']);
        this.go('bestiario');
      };
      this.items.push(use);
      body.append(h('div', 'app-sub', `Biglietti di pesca: ${tickets} · ognuno ti dà ${TICKET_CASTS} lanci in più, il giorno che vuoi`), use);
    }
    this.screen.append(this.header('Bestiario'), ...(tabs.length ? [h('div', 'shop-tabs', undefined, tabs)] : []), body);
    this.highlight();
  }

  /** One creature: in its tank, its line (or a hint while unknown), record, first day, how many. */
  private renderFishPage(all: BestiaryEntry[], i: number): void {
    const f = all[i];
    if (!f) {
      this.fishPage = null;
      return this.renderBestiario();
    }
    const ok = f.caught > 0;
    const rarity = { comune: 'Comune', noncomune: 'Non comune', raro: 'Raro ✦', leggendario: 'Leggendario ✦✦✦' }[f.kind];
    const date = (k: string) => new Date(`${k}T12:00:00`).toLocaleDateString('it-IT', { day: 'numeric', month: 'long' });
    const row = (label: string, value: string) => h('div', 'fish-stat', undefined, [h('span', 'fish-stat-label', label), h('span', '', value)]);
    const tank = h('div', `fish-tank${ok ? '' : ' unknown'}${this.bestiaryTab === 'insetti' || this.bestiaryTab === 'minuscoli' ? ' insect' : ''}`, undefined, [h('span', 'fish-tank-num', `#${String(f.number).padStart(2, '0')}`), Object.assign(h('img', 'fish-tank-pic'), { src: f.image, alt: '' })]);
    const info = h('div', 'fish-info', undefined, [
      h('div', 'fish-name', ok ? f.name : '???'),
      h('span', `fish-rarity ${f.kind}`, rarity),
      ok ? h('div', 'fish-note', f.note) : h('div', 'fish-hint', `Indizio: «${f.hint}»`),
      h('div', 'fish-stats', undefined, [
        row('Record', f.record !== null ? sizeText(f.record, 'unit' in f ? (f.unit as 'mm' | undefined) : undefined) : '—'),
        row('Prima volta', f.firstDay ? date(f.firstDay) : ok ? 'prima dei record' : '—'),
        row(f.verb, ok ? (f.caught === 1 ? 'una volta' : `${f.caught} volte`) : 'mai'),
      ]),
      h('div', 'phone-hint fish-foot', '◀ ▶ sfoglia · B indice'),
    ]);
    // touch: the two halves of the tank leaf through the book
    tank.onclick = (e) => this.flipFish((e as MouseEvent).offsetX < tank.clientWidth / 2 ? -1 : 1);
    this.screen.append(this.header('Bestiario'), h('div', 'app-body fish-page', undefined, [tank, info]));
  }

  private flipFish(step: number): void {
    if (this.fishPage === null) return;
    const n = this.bestiaryEntries().length;
    this.fishPage = (this.fishPage + step + n) % n;
    this.sel = this.fishPage + this.bestiaryTabs.length;
    sfx.page();
    this.redraw();
  }

  /** Draws the current app again, keeping where she is (selection, open page). */
  private redraw(): void {
    this.items = [];
    this.screen.replaceChildren();
    if (this.view === 'bestiario') this.renderBestiario();
    if (this.view === 'trofei') this.renderTrofei();
  }

  private async openBox(day: number, st: string, cell?: HTMLElement): Promise<void> {
    if (unwrapping) return;
    const t = now();
    const sp = specialsView(store.state, t, photoIds());
    // what is ready first: the tree, today's box, then the star
    if (day === 1 && sp.tree === 'ready') return this.claimTreeHere();
    if (st === 'today' && adventToday(store.state, t).status === 'ready') return this.openTodayBox(day, cell);
    if (day >= 2 && sp.days[day - 2] === 'ready') return this.claimSpecialHere();
    const item = ADVENT[day - 1];
    const lines: string[] = [];
    if (st === 'opened' && item) lines.push(item.sprite ? `${day} dicembre: ${item.name}.` : `${day} dicembre: una sorpresa speciale!`);
    else if (st === 'missed') lines.push("Questo pacchetto è rimasto chiuso… ma il mercante del weekend ce l'ha, in giardino.");
    else if (st === 'future') lines.push("Ancora un po' di pazienza!");
    else lines.push(`Il pacchetto si apre con i ${QUIZ_GOAL} quiz di oggi.`);
    if (day === 1) lines.push('La stellina del 1° dicembre: il tuo albero da addobbare.');
    else {
      const s = sp.days[day - 2];
      const got = specialOn(store.state, `${seasonYear()}-12-${String(day).padStart(2, '0')}`);
      const o = got ? ornamentOf(got) : null;
      if (s === 'claimed' && o) lines.push(`Stellina: ${ornamentName(o)} (${rarityLabel(o)}).`);
      else if (s === 'missed') lines.push(store.state.tree.given ? "La stellina è rimasta spenta: il mercante del weekend ce l'ha." : 'La stellina è rimasta spenta.');
      else if (s === 'today') lines.push(store.state.tree.given ? `La stellina si accende completando la giornata: ${QUIZ_GOAL} quiz e una scheda.` : 'Prima prendi il tuo albero nella casella 1!');
    }
    if (st === 'today' && adventToday(store.state, t).status === 'locked') sfx.cancel();
    await think(this.hud, this.modals, lines);
  }

  private async openTodayBox(day: number, cell?: HTMLElement): Promise<void> {
    const r = openAdvent(store.state, now());
    if (!r) return;
    store.set(r.state);
    logEvent('collect', `advent ${day}`);
    if (cell) await unwrap(cell, giftUrl(day === 24 ? 'big' : 'small', true));
    if (r.item.sprite) await unbox(this.hud, this.modals, { name: r.item.name, image: furnitureDataUrl(r.item.sprite), note: `Casella ${day}! Nello zaino: lo posi da Arreda.`, box: { closed: giftUrl('small'), open: giftUrl('small', true) } });
    else if (r.item.book) {
      await unbox(this.hud, this.modals, { name: r.item.name, image: spriteUrl('ui', `book-${r.item.book}`), note: 'Quattro ricette nuove nel Ricettario, e nello zaino un regalo per la casa.', box: { closed: giftUrl('big'), open: giftUrl('big', true) } });
      await think(this.hud, this.modals, line('natale.libro', ['Il libro delle ricette di Natale!', 'Tacchino arrosto, lasagne, struffoli, cotechino e lenticchie: li trovi nel Ricettario.', 'Il tacchino è la più difficile… vediamo se ti viene a tre stelle.']));
    }
    this.go('avvento');
  }

  /** The 1st of December: the tree, and how the stars work. */
  private async claimTreeHere(): Promise<void> {
    const s = claimTree(store.state, now());
    if (!s) return;
    store.set(s);
    logEvent('collect', 'tree');
    await unbox(this.hud, this.modals, { name: 'Albero da addobbare', image: furnitureDataUrl(TREE_SPRITE), note: 'Nello zaino: mettilo dove vuoi con Arreda.', box: { closed: giftUrl('big'), open: giftUrl('big', true) } });
    await think(
      this.hud,
      this.modals,
      line('natale.alberoArrivato', [
        'Un albero tutto da addobbare!',
        `Ogni giorno in cui completi tutto (${QUIZ_GOAL} quiz e una scheda), nell'Avvento si accende una stellina: dentro c'è una decorazione per l'albero.`,
        'Alcune sono rare… e qualcuna nasconde un ricordo speciale.',
        'Mettilo dove vuoi con Arreda, poi avvicinati per addobbarlo.',
        "Prendi una decorazione dalla scatola e mettila dove vuoi: l'albero lo fai tu.",
      ], { nome: store.state.playerName ?? 'amore' }),
      content().portraits?.['lui-normale'],
    );
    emit('treeClaimed');
    this.go('avvento');
  }

  /** Today's star (or a photo left after the 24th): an ornament for the tree. */
  private async claimSpecialHere(): Promise<void> {
    if (unwrapping) return;
    const r = claimSpecial(store.state, now(), photoIds());
    if (!r) {
      sfx.cancel();
      await think(this.hud, this.modals, [`La stellina si accende completando la giornata: ${QUIZ_GOAL} quiz e una scheda.`]);
      return;
    }
    store.set(r.state);
    logEvent('collect', `special ${r.ornament.id}`);
    await unbox(this.hud, this.modals, { name: ornamentName(r.ornament), image: ornamentImage(r.ornament), note: `${rarityLabel(r.ornament)} · Nella scatola dell'albero: avvicinati all'albero per appenderla.`, box: { closed: giftUrl('medium'), open: giftUrl('medium', true) }, aura: r.ornament.rarity });
    if (r.ornament.photo) await showMemory(this.hud, this.modals, r.ornament.id);
    this.go('avvento');
  }

  // ---- Arreda: the backpack, and the way into the arrange mode --------------------------

  private async resetRoomHere(): Promise<void> {
    const room = currentRoom();
    if (!room) return;
    const pick = await choose(this.hud, this.modals, "Rimetto questa stanza com'era all'inizio?", ['Sì, rimettila', 'No']);
    if (pick !== 0) return;
    store.set({ ...store.state, home: resetRoom(homeOf(store.state.home, ROOMS), room, ROOMS) });
    sfx.confirm();
    this.go('arreda');
  }

  /** The Zaino: what she carries (magic portions and dust, fishing tickets, jokers), each with what it is for. */
  private renderZaino(): void {
    const key = dayKey(now());
    const jokers = streakOf(store.state.streakDays, key, store.state.jokerGifts).jokers;
    const list = backpack(store.state, jokers);
    const body = h('div', 'app-body');
    if (!list.length) body.append(h('div', 'app-sub', 'Lo zaino è vuoto. Gli insetti delle rive del lago lasciano un pizzico di polvere magica.'));
    for (const it of list) {
      const item = ITEMS[it.id];
      // the boat's parts are drawn among the furniture (their festa uses the same drawing)
      const url = spriteUrl('ui', item.sprite ?? `item-${it.id}`) || spriteUrl('furniture', item.sprite ?? '');
      const pic = url ? Object.assign(h('img', 'backpack-pic'), { src: url, alt: '' }) : h('span', 'backpack-pic', item.icon);
      body.append(
        h('div', 'shop-item backpack-item', undefined, [
          pic,
          h('div', 'shop-info', undefined, [h('div', 'shop-title', `${item.name} ×${it.count}`), h('div', 'shop-price', item.about)]),
        ]),
      );
    }
    this.screen.append(this.header('Zaino'), body);
  }

  private renderArreda(): void {
    const home = homeOf(store.state.home, ROOMS);
    const body = h('div', 'app-body');
    const fix = h('button', 'shop-item arrange-start', undefined, [h('div', 'shop-info', undefined, [h('div', 'shop-title', '🛋️ Sistema questa stanza'), h('div', 'shop-price', 'Sposta mobili, quadri e poster dove sei adesso')])]);
    fix.onclick = () => {
      this.close();
      void arrange();
    };
    this.items.push(fix);
    body.append(fix);
    const reset = h('button', 'shop-item', undefined, [h('div', 'shop-info', undefined, [h('div', 'shop-title', "↺ Rimetti questa stanza com'era"), h('div', 'shop-price', "I mobili della stanza tornano al loro posto; quello che hai aggiunto va nello zaino")])]);
    reset.onclick = () => void this.resetRoomHere();
    this.items.push(reset);
    body.append(reset);
    if (store.state.parcels.length) body.append(h('div', 'app-sub', `📦 ${store.state.parcels.length} ${store.state.parcels.length === 1 ? 'pacco' : 'pacchi'} da aprire in cortile, vicino al cancello.`));
    body.append(h('div', 'quest-title', `Nello zaino (${home.backpack.length})`));
    if (!home.backpack.length)
      body.append(
        h('div', 'empty-state', undefined, [
          Object.assign(h('img', 'empty-pic'), { src: spriteUrl('ui', 'app-zaino'), alt: '' }),
          h('div', '', 'Lo zaino è vuoto: quello che compri arriva qui, dopo aver aperto il pacco in cortile.'),
        ]),
      );
    // what just arrived comes first, marked new (the dot on the app goes away)
    // new: by the single piece (older saves marked the kind)
    const newSet = new Set(store.state.newPieces);
    const isNew = (it: { uid: string; sprite: string }) => newSet.has(it.uid) || newSet.has(it.sprite);
    const bag = [...home.backpack.filter(isNew), ...home.backpack.filter((it) => !isNew(it))];
    if (newSet.size) {
      store.set(seenNewPieces(store.state));
      logEvent('seen', `new pieces ${[...newSet].join(',')}`);
    }
    for (const it of bag) {
      body.append(
        this.row(...this.pieceLook(it), isNew(it) ? '✨ Nuovo! Posalo in questa stanza' : 'Posalo in questa stanza', isNew(it) ? 'fresh' : '', () => {
          this.close();
          void arrange(it);
        }),
      );
    }
    this.screen.append(this.header('Arreda'), body);
    this.sel = Math.min(this.sel, Math.max(0, this.items.length - 1));
    this.highlight();
  }

  /** Picture and name of a piece: a poster shows itself, not its empty frame. */
  private pieceLook(it: { uid: string; sprite: PieceSprite; tint?: string }): [string, string] {
    const poster = it.uid.startsWith('poster:') ? content().shop?.find((x) => `poster:${x.id}` === it.uid) : undefined;
    return poster ? [poster.big, `Poster: ${poster.title}`] : [furnitureDataUrl(it.sprite, it.tint), itemName(it.sprite)];
  }

  /** Something she cannot buy yet: what it asks for, and a tap says how to get there. */
  private lockedRow(img: string | null, title: string, req: Requirement | null): HTMLElement {
    const r = req ?? { level: 1, quizzes: 0 };
    return this.row(img, title, requirementText(store.state, r), 'locked', () =>
      void think(this.hud, this.modals, [title, `Si sblocca al livello ${r.level}, con ${r.quizzes} quiz fatti nel gioco.`, `Per ora: livello ${levelForXp(store.state.xp)}, ${store.state.quizTotal ?? 0} quiz.`]),
    );
  }

  private row(img: string | null, title: string, sub: string, cls: string, onClick: () => void): HTMLElement {
    const row = h('button', `shop-item ${cls}`, undefined, [
      img ? Object.assign(h('img', 'shop-thumb'), { src: img, alt: '' }) : h('span', 'shop-thumb shop-note', '♪'),
      h('div', 'shop-info', undefined, [h('div', 'shop-title', title), h('div', 'shop-price', sub)]),
    ]);
    row.onclick = onClick;
    this.items.push(row);
    return row;
  }

  private fillPosterShop(body: HTMLElement): void {
    const s = store.state;
    const items = (content().shop ?? []).filter((it) => !it.gift && !it.friend); // presents are not on sale
    if (items.length === 0) body.append(h('div', 'empty', 'Il negozio è chiuso.'));
    for (const it of byAvailability(items, (it) => requirementFor('poster', it.price), (it) => s.owned.includes(it.id))) {
      const owned = s.owned.includes(it.id);
      const req = requirementFor('poster', it.price);
      body.append(owned || meets(s, req) ? this.row(it.big, it.title, owned ? 'Già tuo ✓' : `● ${it.price}`, owned ? 'owned' : '', () => void this.buyPoster(it.id)) : this.lockedRow(it.big, it.title, req));
    }
  }

  private fillMusicShop(body: HTMLElement): void {
    const s = store.state;
    // gift tracks are never sold (they arrive as prizes)
    // a place track only once she has heard it in its place (core/placeMusic.ts)
    const tracks = (content().music ?? []).filter((m) => !m.gift && onSale(m, s));
    if (tracks.length === 0) body.append(h('div', 'empty', 'Niente musica, per ora.'));
    for (const m of byAvailability(tracks, (m) => requirementFor('poster', m.price), (m) => m.price === 0 || s.owned.includes(`music:${m.id}`))) {
      const owned = m.price === 0 || s.owned.includes(`music:${m.id}`);
      const playing = music.current === m.id;
      const sub = playing ? '♪ In riproduzione' : owned ? 'Tua · A per ascoltarla' : `● ${m.price}`;
      const req = requirementFor('poster', m.price);
      body.append(owned || meets(s, req) ? this.row(null, m.title, sub, owned ? 'owned' : '', () => void this.onTrack(m.id)) : this.lockedRow(null, m.title, req));
    }
  }

  private fillMyPosters(body: HTMLElement): void {
    const s = store.state;
    const mine = (content().shop ?? []).filter((it) => s.owned.includes(it.id));
    if (mine.length === 0) body.append(h('div', 'empty', 'Non hai ancora poster: li trovi nella scheda Poster.'));
    for (const it of mine) {
      const at = posterWhere(s, it.id);
      const where = at === 'zaino' ? 'Nello zaino' : at ? `Appeso: ${ROOMS[at.room]?.name ?? at.room}` : 'Non appeso';
      body.append(this.row(it.big, it.title, where, '', () => void this.managePoster(it.id)));
    }
  }

  private async buyPoster(id: string): Promise<void> {
    const it = content().shop?.find((x) => x.id === id);
    if (!it) return;
    if (store.state.owned.includes(id)) return this.managePoster(id);
    // she can look at it big before deciding
    let pick: number | null;
    for (;;) {
      pick = await choose(this.hud, this.modals, `${it.title}`, [`Compra per ● ${it.price}`, 'Guardalo in grande', 'Lascia stare']);
      if (pick !== 1) break;
      await viewImage(this.hud, this.modals, it.big, it.title, `● ${it.price} monetine`);
    }
    if (pick !== 0) return;
    const r = buy(store.state, it);
    if (!r.ok) {
      await think(this.hud, this.modals, [r.reason === 'monetine' ? `Servono ${it.price} monetine: fai qualche scheda in più!` : 'È già tuo!']);
      return;
    }
    store.set(r.state);
    sfx.purchase();
    await think(this.hud, this.modals, [`${it.title}: comprato!`, r.where ? `L'ho appeso qui: ${r.where}. Lo sposti dove vuoi con Arreda, come un quadro.` : 'È nello zaino: appendilo dove vuoi con Arreda.'], it.big);
    this.go('negozio');
  }

  /** A poster of hers: look at it, hang it here (from the backpack) or take it down. Moving it is Arreda's job. */
  private async managePoster(id: string): Promise<void> {
    const it = content().shop?.find((x) => x.id === id);
    if (!it) return;
    const at = posterWhere(store.state, id);
    const options = ['Guarda', ...(at === 'zaino' ? ['Appendilo in questa stanza'] : at ? ['Mettilo nello zaino'] : []), 'Lascia stare'];
    const pick = await choose(this.hud, this.modals, it.title, options);
    const chosen = pick === null ? null : options[pick];
    if (chosen === 'Guarda') await viewImage(this.hud, this.modals, it.big, it.title);
    else if (chosen === 'Appendilo in questa stanza') {
      this.close();
      void arrange({ uid: `poster:${id}`, sprite: 'gen:posterFrame' });
      return;
    } else if (chosen === 'Mettilo nello zaino') {
      store.set({ ...store.state, home: toBackpack(homeOf(store.state.home, ROOMS), `poster:${id}`) });
      await think(this.hud, this.modals, ['Messo nello zaino.', 'Per spostarlo su un altro muro usa Arreda: si prende e si posa come un quadro.']);
    }
    this.go('negozio');
  }

  private async onTrack(id: string): Promise<void> {
    const m = content().music?.find((x) => x.id === id);
    if (!m) return;
    const owned = m.price === 0 || store.state.owned.includes(`music:${id}`);
    if (!owned) {
      const pick = await choose(this.hud, this.modals, m.title, [`Compra per ● ${m.price}`, 'Lascia stare']);
      if (pick !== 0) return;
      const r = buy(store.state, { id: `music:${id}`, price: m.price });
      if (!r.ok) {
        await think(this.hud, this.modals, [r.reason === 'monetine' ? `Servono ${m.price} monetine: fai qualche scheda in più!` : 'È già tua!']);
        return;
      }
      store.set(r.state);
      sfx.purchase();
    }
    await music.play(id, store.state.owned);
    this.go('negozio');
  }

  private highlight(): void {
    this.items.forEach((el, i) => el.classList.toggle('selected', i === this.sel));
    this.items[this.sel]?.scrollIntoView({ block: 'nearest' });
  }

  /** One step back: from a photo to the gallery, from a chat to the list, else home. */
  private back(): void {
    if (this.view === 'messaggi' && this.chatWith) {
      this.chatWith = null;
      return this.go('messaggi');
    }
    if (this.view === 'rubrica' && this.contactOpen) {
      this.contactOpen = null;
      return this.go('rubrica');
    }
    if (this.view === 'trofei' && this.trophyPage !== null) {
      this.trophyPage = null;
      this.redraw();
      return;
    }
    if (this.view === 'bestiario' && this.fishPage !== null) {
      // back to the index, on the fish she was looking at
      this.fishPage = null;
      this.redraw();
      return;
    }
    this.go(this.view === 'foto' ? 'galleria' : 'home');
  }

  private header(title: string): HTMLElement {
    const back = h('button', 'app-back', '‹');
    back.onclick = () => this.back();
    return h('div', 'app-header', undefined, [back, h('span', '', title)]);
  }

  private renderHome(): void {
    const s = store.state;
    const unread = this.threads().reduce((a, t) => a + t.unread, 0);
    const todo = questStatus(s, gameNow(), now()).filter((q) => !q.done).length;
    const time = now();
    const clock = h('div', 'phone-clock', `${String(time.getHours()).padStart(2, '0')}:${String(time.getMinutes()).padStart(2, '0')}`);
    const grid = h('div', 'app-grid');
    const apps = visibleApps();
    if (this.sel >= apps.length) this.sel = 0;
    apps.forEach((app, i) => {
      const advent = app.id === 'avvento' ? toCollect(s, time, photoIds()).filter((x) => ADVENT_KINDS.includes(x.kind)).length : 0;
      const badge =
        app.id === 'messaggi' && unread
          ? unread
          : app.id === 'promemoria' && todo
            ? todo
            : app.id === 'arreda'
              ? s.newPieces.length
              : app.id === 'calendario'
                ? toCollect(s, time).filter((x) => !ADVENT_KINDS.includes(x.kind)).length
                : advent;
      const tile = h('button', 'app-tile', undefined, [
        appIcon(app),
        h('span', 'app-label', app.label),
        ...(badge ? [h('span', 'app-badge', String(badge))] : []),
      ]);
      tile.style.setProperty('--app', app.color);
      tile.dataset.app = app.id;
      tile.onclick = () => this.go(app.id);
      this.items.push(tile);
      if (i === this.sel) tile.classList.add('selected');
      grid.append(tile);
    });
    this.screen.append(clock, grid, h('div', 'phone-hint', 'A apri · B chiudi'));
  }

  private renderPromemoria(): void {
    const status = questStatus(store.state, gameNow(), now());
    const body = h(
      'div',
      'app-body',
      undefined,
      status.map((q) =>
        h('div', `quest ${q.done ? 'done' : ''}`, undefined, [
          h('span', 'quest-check', q.done ? '✓' : ''),
          h('div', '', undefined, [h('div', 'quest-title', q.title), h('div', 'quest-where', q.where)]),
        ]),
      ),
    );
    this.screen.append(this.header('Promemoria'), h('div', 'app-sub', 'Oggi'), body);
  }

  /** the chat open in Messaggi (null: the list of chats) */
  private chatWith: ContactId | null = null;

  /** Every chat on her phone: his, and the friends whose content is sealed. */
  private threads(): Thread[] {
    const c = content();
    const pools: Partial<Record<ContactId, MessagePool>> = {};
    if (c.messages) pools.lui = c.messages;
    for (const id of ['cugina', 'amica'] as const) {
      const chat = c.chats?.[id];
      if (chat) pools[id] = chat.messages ?? { slots: {} };
    }
    return threadsView(store.state, pools, now());
  }

  private contactName(c: ContactId): string {
    if (c === 'lui') return line('chat.name', ['Amo'])[0] ?? 'Amo';
    return content().chats?.[c]?.name ?? (c === 'cugina' ? 'Cugina' : 'Amica');
  }

  /** Messaggi: the list of chats (the open one if she chose one). */
  private renderMessaggi(): void {
    if (this.chatWith) return void this.renderChat(this.chatWith);
    const body = h('div', 'app-body chat-list');
    this.screen.append(this.header('Messaggi'), body);
    for (const t of this.threads()) {
      const face = content().portraits?.[`${t.contact}-normale`];
      const avatar = face ? Object.assign(h('img', 'chat-avatar'), { src: face, alt: '' }) : h('span', 'chat-avatar empty', t.contact === 'lui' ? '❤️' : '💬');
      const row = h('button', `chat-row${t.unread ? ' unread' : ''}`, undefined, [
        avatar,
        h('span', 'chat-row-text', undefined, [h('span', 'chat-row-name', this.contactName(t.contact)), h('span', 'chat-row-last', t.last?.text ?? 'Nessun messaggio oggi')]),
        h('span', 'chat-row-side', undefined, [h('span', 'chat-row-time', t.last?.time ?? ''), ...(t.unread ? [h('span', 'app-badge chat-badge', String(t.unread))] : [])]),
      ]);
      row.onclick = () => {
        this.chatWith = t.contact;
        sfx.page();
        this.go('messaggi');
      };
      this.items.push(row);
      body.append(row);
    }
    this.highlight();
  }

  /**
   * The chat with him: today's messages (some with replies to choose), his reactions to what she
   * did, and two quiz questions a day to answer right there. All on the real clock.
   */
  private async renderChat(contact: ContactId): Promise<void> {
    const body = h('div', 'app-body chat');
    this.screen.append(this.header(`${this.contactName(contact)}  ${heartsText(heartsOf(store.state, contact))}`), body);
    const s = store.state;
    const t = now();
    const thread = this.threads().find((x) => x.contact === contact);
    const today = thread?.messages ?? [];
    type Entry = { time: string; nodes: HTMLElement[] };
    const entries: Entry[] = [];
    const his = (text: string, time: string, extra: HTMLElement[] = []) => h('div', 'bubble', undefined, [h('div', '', text), ...extra, h('div', 'bubble-time', time)]);
    const hers = (text: string) => h('div', 'bubble mine', text);

    for (const m of today) {
      const nodes = [his(m.text, m.time)];
      if (m.choices) {
        const picked = s.chatChoices[m.id];
        if (picked !== undefined) {
          nodes.push(hers(m.choices.options[picked] ?? ''));
          if (m.choices.replies[picked]) nodes.push(his(m.choices.replies[picked] ?? '', m.time));
        } else {
          nodes.push(
            h(
              'div',
              'chat-choices',
              undefined,
              m.choices.options.map((o, i) => {
                const b = h('button', 'chat-choice', o);
                b.onclick = () => {
                  // answering in someone's chat: a point for their hearts (once a day)
                  const replied = chatReply(pickChoice(store.state, m.id, i), contact, now());
                  // answering a friend counts for the day's "Sentire un'amica"
                  store.set(contact !== 'lui' ? (creditQuest(replied, 'amica', gameNow()) ?? replied) : replied);
                  sfx.confirm();
                  this.go('messaggi');
                };
                return b;
              }),
            ),
          );
        }
      }
      entries.push({ time: m.time, nodes });
    }
    for (const e of thread?.log ?? []) entries.push({ time: e.time, nodes: [his(e.text, e.time)] });

    // quiz questions from him
    const due = contact === 'lui' ? chatQuizzesDue(t) : [];
    if (due.length) {
      const bank = await loadBank().catch(() => null);
      if (this.view !== 'messaggi') return;
      if (bank) {
        for (const q of due) {
          // drawn at random once (half the time from the chapters she should review), then kept
          let qid = store.state.chatQuizPick[q.id];
          if (!qid) {
            const review = statsView(store.state, t, bank.chapters).review.map((x) => x.chapter);
            const pool = review.length && Math.random() < 0.5 ? bank.questions.filter((x) => review.includes(x.chapter)) : bank.questions;
            qid = pool[Math.floor(Math.random() * pool.length)]?.id ?? '';
            store.set(assignChatQuestion(store.state, q.id, qid));
          }
          const question = bank.questions.find((x) => x.id === qid);
          if (!question) continue;
          const img = question.image ? [Object.assign(h('img', 'chat-quiz-img'), { src: imageSrc(question.image), alt: '' })] : [];
          const nodes = [his(line('chat.quiz', ['Domanda per te, amore: vero o falso?'])[0] ?? '', q.time, [h('div', 'chat-quiz-text', question.text), ...img])];
          const answered = s.chatQuiz[q.id];
          if (answered === undefined) {
            const btn = (value: boolean) => {
              const b = h('button', `chat-choice ${value ? 'vero' : 'falso'}`, value ? 'Vero' : 'Falso');
              b.onclick = () => {
                const r = answerChatQuiz(store.state, q.id, value === question.answer);
                store.set(r.state);
                if (value === question.answer) sfx.coin();
                else sfx.cancel();
                if (r.reward) this.toastReward(r.reward);
                this.go('messaggi');
              };
              return b;
            };
            nodes.push(h('div', 'chat-choices', undefined, [btn(true), btn(false)]));
          } else {
            const given = answered ? question.answer : !question.answer;
            nodes.push(hers(given ? 'Vero' : 'Falso'));
            nodes.push(
              his(
                answered
                  ? (line('chat.quiz.giusto', ['Esatto! Brava 👏'])[0] ?? '')
                  : `${line('chat.quiz.sbagliato', ['Eh no…'])[0] ?? ''} Era ${question.answer ? 'vero' : 'falso'}.`,
                q.time,
              ),
            );
          }
          entries.push({ time: q.time, nodes });
        }
      }
    }

    entries.sort((x, y) => (x.time < y.time ? -1 : x.time > y.time ? 1 : 0));
    if (!entries.length) body.append(h('div', 'empty', 'Ancora nessun messaggio oggi.'));
    for (const e of entries) body.append(...e.nodes);
    requestAnimationFrame(() => (body.scrollTop = body.scrollHeight));
    if (thread) store.set(markThreadRead(store.state, thread));
  }

  private toastReward(r: { xp: number; coins: number }): void {
    const t = document.querySelector('.toast');
    if (t) {
      t.textContent = `+${r.xp} XP, +${r.coins} monetine`;
      t.classList.add('show');
      window.setTimeout(() => t.classList.remove('show'), 1600);
    }
  }

  /** the person open in Rubrica (null: the list) */
  private contactOpen: ContactId | null = null;

  /** Rubrica: the people on her phone; each one's card shows where the friendship stands. */
  private renderRubrica(): void {
    if (this.contactOpen) return this.renderContact(this.contactOpen);
    const body = h('div', 'app-body chat-list');
    this.screen.append(this.header('Rubrica'), body);
    for (const t of this.threads()) {
      const c = t.contact;
      const v = friendshipView(store.state, c, now());
      const face = content().portraits?.[`${c}-normale`];
      const avatar = face ? Object.assign(h('img', 'chat-avatar'), { src: face, alt: '' }) : h('span', 'chat-avatar empty', '👤');
      const bar = friendBar(v, 'small');
      const row = h('button', 'chat-row', undefined, [
        avatar,
        h('span', 'chat-row-text', undefined, [
          h('span', 'chat-row-name', this.contactName(c)),
          // the friendship: three hearts and the way to the next one, said in words (not a second heart by the name)
          h('span', 'friend-row', undefined, [
            h('span', 'friend-hearts small', undefined, [0, 1, 2].map((i) => h('span', `heart-slot ${v.hearts >= i + 1 ? 'full' : v.hearts >= i + 0.5 ? 'half' : 'off'}`, '♥'))),
            bar,
            h('span', 'friend-label', 'cuori'),
          ]),
        ]),
      ]);
      row.onclick = () => {
        this.contactOpen = c;
        sfx.page();
        this.go('rubrica');
      };
      this.items.push(row);
      body.append(row);
    }
    this.highlight();
  }

  /** A card: the portrait, the hearts, the bar to the next half heart, the next gift, how it grows. */
  private renderContact(c: ContactId): void {
    const v = friendshipView(store.state, c, now());
    const face = content().portraits?.[`${c}-normale`];
    const pic = face ? Object.assign(h('img', 'friend-face'), { src: face, alt: '' }) : h('div', 'friend-face empty', '👤');
    const bar = friendBar(v);
    const special: Record<ContactId, string> = { lui: 'cucinare insieme', cugina: 'un tè sul divano', amica: 'tre quiz insieme' };
    const write = h('button', 'picker-ok', '💬 Scrivi');
    write.onclick = () => {
      this.chatWith = c;
      this.go('messaggi');
    };
    const call = h('button', 'picker-cancel', '📞 Chiama');
    call.onclick = () => void this.call(c);
    this.items.push(write, call);
    const info = h('div', 'friend-info', undefined, [
      h('div', 'friend-name', this.contactName(c)),
      // three places: full, half, empty
      h('div', 'friend-hearts', undefined, [0, 1, 2].map((i) => h('span', `heart-slot ${v.hearts >= i + 1 ? 'full' : v.hearts >= i + 0.5 ? 'half' : 'off'}`, '♥'))),
      bar,
      h('div', 'app-sub', v.max ? 'Al massimo! ❤️' : `${v.into}/${v.of} verso il prossimo mezzo cuore${v.pending ? ` · +${v.pending} in attesa` : ''}`),
      // what is waiting, in plain words
      ...(v.pending
        ? [h('div', 'friend-pending', `✏️ Hai ${v.pending} ${v.pending === 1 ? 'punto' : 'punti'} in attesa (la parte a strisce): registra la scheda di oggi sulla poltrona e passano ai cuori. Se la giornata finisce senza scheda, si perdono.`)]
        : []),
      ...(v.nextGift ? [h('div', 'app-sub', '🎁 Al prossimo cuore pieno arriva un regalo')] : []),
      h('div', 'friend-how', `Cresce aprendo la porta quando passa, con due chiacchiere, con ${special[c]} e sentendovi ogni giorno (chat o chiamata). I punti contano quando registri la scheda del giorno.`),
      h('div', 'panel-buttons', undefined, [write, call]),
    ]);
    this.screen.append(this.header('Rubrica'), h('div', 'app-body friend-card', undefined, [pic, info]));
    this.highlight();
  }

  /** A phone call: their portrait, one of their lines; with him a little reward, with a friend a point of heart. */
  private async call(c: ContactId): Promise<void> {
    // calls are for the afternoon (the morning has its own chores; the day's "Fare una
    // telefonata" shows up after lunch); once a game day per person
    const s = store.state;
    if (s.calendar.phase === 'mattina') {
      sfx.cancel();
      await think(this.hud, this.modals, [c === 'lui' ? 'Lo chiamo nel pomeriggio.' : 'La chiamo nel pomeriggio.']);
      return;
    }
    const portrait = content().portraits?.[`${c}-normale`];
    const done = c === 'lui' ? s.calledDay === s.calendar.day : s.friends[c]?.lastCall === s.calendar.day;
    if (done) {
      await think(this.hud, this.modals, ['Ci siamo già sentiti oggi ❤️']);
      return;
    }
    sfx.open();
    // his lines are `chiamata` (and `chiamata#2`, …); a friend's `chiamata.<who>` (and `#2`, …)
    const base = c === 'lui' ? 'chiamata' : `chiamata.${c}`;
    const keys = Object.keys(content().lines ?? {}).filter((k) => k === base || k.startsWith(`${base}#`));
    const key = keys[Math.floor(Math.random() * keys.length)] ?? base;
    const drafts: Record<ContactId, string[]> = {
      lui: ['Pronto? Ehi, ciao!', "Com'è andata oggi?", 'Dai, ci sentiamo stasera ❤️'],
      cugina: ['Pronto? Ciao!', "Che bello sentirti! Com'è andata oggi?", 'Dai, ci sentiamo presto. Ti voglio bene!'],
      amica: ['Pronto? Ehi!', 'Allora, quanti quiz oggi?', 'Brava, continua così! Ci sentiamo.'],
    };
    await think(this.hud, this.modals, line(key, drafts[c]), portrait);
    logEvent('call', c);
    if (c === 'lui') {
      const r = callHim(store.state, gameNow());
      store.set(creditQuest(r.state, 'chiama', gameNow()) ?? r.state);
      if (r.reward) this.toastReward(r.reward);
    } else {
      const before = heartsOf(store.state, c);
      const next = callFriend(store.state, c, now());
      // a call to anyone counts for the day's "Fare una telefonata"; to a friend, for "Sentire un'amica" too
      if (next) {
        const a = creditQuest(next, 'chiama', gameNow()) ?? next;
        store.set(creditQuest(a, 'amica', gameNow()) ?? a);
      }
      const after = heartsOf(store.state, c);
      if (after > before) {
        sfx.sparkle();
        services().toast(`${this.contactName(c)} ${heartsText(after)}`);
      }
    }
    if (this.isOpen && this.view === 'rubrica') this.go('rubrica');
  }

  private renderGalleria(): void {
    const level = progressInLevel(store.state.xp).level;
    const photos = content().gallery ?? [];
    const grid = h('div', 'app-body gallery');
    if (photos.length === 0) grid.append(h('div', 'empty', 'La galleria è vuota.'));
    photos.forEach((p, i) => {
      const unlocked = level >= p.level;
      const cell = h('button', `photo ${unlocked ? '' : 'locked'}`, undefined, unlocked ? [Object.assign(h('img'), { src: p.src, alt: p.title })] : [h('span', 'lock-level', `Liv. ${p.level}`)]);
      cell.onclick = () => {
        if (!unlocked) return;
        this.photoIndex = i;
        this.go('foto');
      };
      this.items.push(cell);
      grid.append(cell);
    });
    this.sel = Math.min(this.sel, Math.max(0, this.items.length - 1));
    this.screen.append(this.header('Galleria'), grid);
    this.highlight();
  }

  private renderFoto(): void {
    const p = content().gallery?.[this.photoIndex];
    if (!p) return this.go('galleria');
    this.screen.append(this.header(p.title), h('div', 'photo-big', undefined, [Object.assign(h('img'), { src: p.src, alt: p.title })]));
  }

  private renderProfilo(): void {
    const s: GameState = store.state;
    const { level, into, needed } = progressInLevel(s.xp);
    const passed = s.schede.filter((x) => x.errors <= PASS_MAX_ERRORS).length;
    const bar = h('div', 'xp-bar', undefined, [h('div', 'xp-fill')]);
    (bar.firstChild as HTMLElement).style.width = `${Math.round((into / needed) * 100)}%`;
    const rows: [string, string][] = [
      ['Schede oggi', String(schedeToday(s, now()))],
      ['Schede in tutto', String(s.schede.length)],
      ['Promosse (≤ 3 errori)', String(passed)],
      ['Monetine', String(s.coins)],
    ];
    const stat = ([k, v]: [string, string]) => h('div', 'stat', undefined, [h('span', '', k), h('b', '', v)]);
    // cooking
    const cooked = Object.entries(s.cookBook);
    const dishes = cooked.reduce((n, [, r]) => n + r.times, 0);
    const perfect = cooked.filter(([, r]) => r.best === 3).length;
    const favourite = [...cooked].sort((a, b) => b[1].times - a[1].times)[0];
    const favTitle = favourite ? ALL_RECIPES.find((r) => r.id === favourite[0])?.title : null;
    const open = unlockedRecipes(RECIPE_BOOK, cookLevelFor(s.cookXp), s.bonusRecipes).length;
    const cooking: [string, string][] = [
      ['Livello di cucina', String(cookLevelFor(s.cookXp))],
      ['Piatti cucinati', String(dishes)],
      ['Stelle in cucina', String(s.cookXp)],
      ['Ricette con 3 stelle', `${perfect} / ${cooked.length}`],
      ['Ricetta preferita', favTitle ?? '–'],
      ['Ricette sbloccate', `${open} / ${RECIPE_BOOK.length}`],
    ];
    // quiz
    const answered = Object.values(s.quizDays).reduce((n, d) => n + Object.values(d).reduce((m, [a]) => m + a, 0), 0);
    const wrong = Object.values(s.quizDays).reduce((n, d) => n + Object.values(d).reduce((m, [, w]) => m + w, 0), 0);
    const quiz: [string, string][] = [
      ['Quiz fatti in tutto', String(s.quizTotal ?? 0)],
      ['Quiz fatti (ultimi 30 giorni)', String(answered)],
      ['Risposte giuste', answered ? `${Math.round(((answered - wrong) / answered) * 100)}%` : '–'],
      ['Schede nel gioco', `${s.exams.length} (${s.exams.filter((e) => e.errors <= PASS_MAX_ERRORS).length} promosse)`],
      ['Spese su Patentino Delivery', String(s.deliveriesTotal)],
    ];
    // her portrait at the top (personal content: only with the secret phrase)
    const face = content().portraits?.['lei-contenta'];
    const body = h('div', 'app-body', undefined, [
      ...(face ? [Object.assign(h('img', 'profile-portrait'), { src: face, alt: '' })] : []),
      ...(s.playerName ? [h('div', 'profile-name', s.playerName)] : []),
      h('div', 'profile-level', `Livello ${level}`),
      bar,
      h('div', 'app-sub', `${into} / ${needed} XP per il prossimo livello · Giorno ${s.calendar.day}`),
      h('div', 'quest-title', 'Schede della patente (app)'),
      ...rows.map(stat),
      h('div', 'quest-title', 'Quiz nel gioco'),
      ...quiz.map(stat),
      h('div', 'quest-title', 'Cucina'),
      ...cooking.map(stat),
    ]);
    this.screen.append(this.header('Profilo'), body);
  }
}
